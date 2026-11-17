/* ============================================================================
   배송 공용 — 국제 주소 · 전화번호 · 배송사 · 배송 추적

   고객 화면(checkout, order-complete, mypage)과
   관리자 화면(admin_shipping, admin_order_detail)이 함께 쓴다.
   custom.js 처럼 defer 없이 불러온다.

   여러 나라로 판매하므로 주소는 나라와 상관없이 쓸 수 있는 형식이다.
   서버 주문(purchase)에는 도시 · 주 · 나라 칸이 따로 없어서 기존 칸에 이렇게 나눠 담는다.

       address       = 도로명 + 호수              "123 Main St, Apt 4B"
       addressdetail = "도시, 주/지역, 국가코드"   "Springfield, IL, US"   "Tokyo, , JP" (지역이 없으면 비움)
       postnum       = 우편번호                   "62704"

       → 화면에는 "123 Main St, Apt 4B, Springfield, IL 62704, United States"

   addressdetail 은 항상 세 칸(쉼표 두 개)으로 저장한다. 그래야 두 칸짜리 예전 주문
   ("Springfield, IL")과 헷갈리지 않는다 (IL 이 이스라엘 국가코드이기도 하다).

   ※ 서버에 city · region · country 칸이 생기면 shipComposeAddress / shipSplitDetail 만 고치면 된다.
   ============================================================================ */

/* 국가 코드 (ISO 3166-1). 이름은 브라우저가 영어로 만들어 준다 (shipCountryName). */
var SHIP_COUNTRY_CODES = (
	"AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ " +
	"CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
	"GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
	"KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ " +
	"NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
	"SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ " +
	"UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW"
).split(" ");

/* 주/지역을 꼭 써야 배송되는 나라 */
var SHIP_REGION_REQUIRED = ["US", "CA", "AU"];

/* 우편번호 제도가 없는 나라 (우편번호를 비워도 된다) */
var SHIP_NO_POSTAL = (
	"AE AG AO AW BF BI BJ BO BS BW BZ CD CF CG CI CK CM DJ DM ER FJ GA GD GH GM GQ GY HK " +
	"JM KI KM KN KP LC ML MO MR MW NR NU QA RW SB SC SL SR ST SY TG TK TL TO TT TV UG VU YE ZW"
).split(" ");

/* 배송사. value 가 서버 deliverycompany 에 그대로 저장된다.
   track 은 송장번호를 넣으면 추적 페이지 주소가 되는 함수. */
var SHIP_CARRIERS = [
	{ value: "Korea Post", name: "Korea Post (EMS · K-Packet)",
	  // 우체국 국제우편은 나라마다 현지 우체국이 이어 받아서, 여러 나라를 한 번에 보여주는 17TRACK 으로 보낸다
	  track: function (c) { return "https://t.17track.net/en#nums=" + c; } },
	{ value: "DHL",   name: "DHL Express",
	  track: function (c) { return "https://www.dhl.com/global-en/home/tracking/tracking-express.html?submit=1&tracking-id=" + c; } },
	{ value: "FedEx", name: "FedEx",
	  track: function (c) { return "https://www.fedex.com/fedextrack/?trknbr=" + c; } },
	{ value: "UPS",   name: "UPS",
	  track: function (c) { return "https://www.ups.com/track?tracknum=" + c; } },
	{ value: "USPS",  name: "USPS",
	  track: function (c) { return "https://tools.usps.com/go/TrackConfirmAction?tLabels=" + c; } }
];

/* ── 나라 ─────────────────────────────────────────────────────────────────── */

var _shipRegionNames = null;
try { _shipRegionNames = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) { }

/** 국가 코드 → 영어 이름 ("JP" → "Japan"). 브라우저가 모르면 코드 그대로. */
function shipCountryName(code) {
	if (!code) { return ""; }
	try { return (_shipRegionNames && _shipRegionNames.of(code)) || code; } catch (e) { return code; }
}

function shipIsCountry(code) {
	return SHIP_COUNTRY_CODES.indexOf(String(code || "").toUpperCase()) >= 0;
}

/** <select> 에 나라 목록을 채운다. 이름순.
    기본으로 고르는 나라는 없다 — 손님이 직접 고른다 (placeholder 칸이 먼저 선택돼 있다). */
function shipFillCountrySelect($sel, selected, placeholder) {
	var list = SHIP_COUNTRY_CODES.map(function (c) { return { code: c, name: shipCountryName(c) }; })
		.sort(function (a, b) { return a.name.localeCompare(b.name); });
	$sel.empty().append($("<option>").val("").text(placeholder || "Select a country"));
	for (var i = 0; i < list.length; i++) {
		$sel.append($("<option>").val(list[i].code).text(list[i].name));
	}
	$sel.val(selected && shipIsCountry(selected) ? selected : "");
}

function shipRegionRequired(country) { return SHIP_REGION_REQUIRED.indexOf(country) >= 0; }
function shipPostalRequired(country) { return SHIP_NO_POSTAL.indexOf(country) < 0; }

/* ── 우편번호 · 전화번호 ─────────────────────────────────────────────────── */

/** 우편번호 검사. 형식은 나라마다 달라서 미국만 엄격히 보고, 나머지는 글자 종류와 길이만 본다. */
function shipIsPostal(country, v) {
	var s = String(v || "").trim();
	if (country === "US") { return /^\d{5}(-\d{4})?$/.test(s); }
	return /^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(s);
}

/** 전화번호 정리. 숫자가 7~15자리가 아니면 null (국제 전화번호 최대 15자리).
    미국 번호 10자리는 +1 (555) 123-4567 로 맞추고, 나머지는 입력한 모양을 그대로 둔다. */
function shipFormatPhone(country, v) {
	var s = String(v || "").trim();
	var d = s.replace(/\D/g, "");
	if (d.length < 7 || d.length > 15) { return null; }
	if (country === "US" && s.charAt(0) !== "+") {
		if (d.length === 11 && d.charAt(0) === "1") { d = d.substring(1); }
		if (d.length === 10) { return "+1 (" + d.substring(0, 3) + ") " + d.substring(3, 6) + "-" + d.substring(6); }
	}
	return s;
}

/* ── 서버 칸 ↔ 입력칸 ─────────────────────────────────────────────────────── */

/** 입력칸 값들을 서버 칸으로 (맨 위 설명 참고) */
function shipComposeAddress(line1, line2, city, region, postal, country) {
	line1 = $.trim(line1 || ""); line2 = $.trim(line2 || "");
	city = $.trim(city || "").replace(/,/g, " "); region = $.trim(region || "").replace(/,/g, " ");
	return {
		address       : line2 ? line1 + ", " + line2 : line1,
		addressdetail : city + ", " + region + ", " + (country || ""),
		postnum       : $.trim(postal || "")
	};
}

/** addressdetail 을 도시 · 지역 · 나라로. 두 칸짜리 예전 주문("Springfield, IL")은 미국으로 본다. */
function shipSplitDetail(detail) {
	var parts = String(detail || "").split(",").map(function (p) { return $.trim(p); });
	if (parts.length >= 3 && shipIsCountry(parts[parts.length - 1])) {
		var country = parts.pop().toUpperCase();
		return { city: parts[0] || "", region: parts.slice(1).join(", "), country: country };
	}
	if (parts.length === 2) { return { city: parts[0], region: parts[1], country: "US" }; }
	return { city: $.trim(detail || ""), region: "", country: "" };
}

/** 서버 칸으로 한 줄 주소. "123 Main St, Apt 4B, Springfield, IL 62704, United States" */
function shipFormatAddress(d) {
	var x = shipSplitDetail(d["addressdetail"]);
	var cityLine = [x.city, [x.region, d["postnum"] || ""].join(" ").trim()]
		.filter(function (s) { return s; }).join(", ");
	return [d["address"] || "", cityLine, shipCountryName(x.country)]
		.filter(function (s) { return s; }).join(", ");
}

/* ── 배송사 · 추적 ───────────────────────────────────────────────────────── */

function shipFindCarrier(value) {
	for (var i = 0; i < SHIP_CARRIERS.length; i++) {
		if (SHIP_CARRIERS[i].value.toLowerCase() === String(value || "").toLowerCase()) { return SHIP_CARRIERS[i]; }
	}
	return null;
}

/** <select> 에 배송사 목록을 채운다. 목록에 없는 예전 값(예: CJ대한통운)도 지워지지 않게 붙여준다. */
function shipFillCarrierSelect($sel, placeholder, current) {
	$sel.empty().append($("<option>").val("").text(placeholder || "Carrier"));
	for (var i = 0; i < SHIP_CARRIERS.length; i++) {
		$sel.append($("<option>").val(SHIP_CARRIERS[i].value).text(SHIP_CARRIERS[i].name));
	}
	if (current && !shipFindCarrier(current)) {
		$sel.append($("<option>").val(current).text(current));
	}
	$sel.val(current || "");
}

/** 송장번호는 공백·하이픈 없이 대문자로 저장한다 (배송사 추적 페이지가 그렇게 받는다). */
function shipCleanTracking(code) {
	return String(code || "").replace(/[\s-]/g, "").toUpperCase();
}

/** 추적 페이지 주소. 배송사를 모르거나 번호가 없으면 null. */
function shipTrackingUrl(carrier, code) {
	var c = shipFindCarrier(carrier);
	var n = shipCleanTracking(code);
	return (c && n) ? c.track(encodeURIComponent(n)) : null;
}
