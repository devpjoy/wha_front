/**
 * common.js — 모든 페이지가 함께 쓰는 최소한의 스크립트.
 *
 * 여기 담는 것은 딱 둘뿐이다.
 *   1) 모바일 메뉴 열고 닫기
 *   2) 장바구니 개수 표시
 *
 * 페이지 하나에서만 쓰는 동작은 그 HTML 안의 <script> 에 둔다.
 */

/* ---- 공통 유틸 ---- */

const TMM = {
	/** 서버 REST 주소. 백엔드 붙이면 이 경로로 호출한다. */
/*	api: {
		cartCount: '/api/cart/count',
	},*/

	/** 가격 표기 (서버가 숫자만 주는 경우 사용) */
	price(amount) {
		return usd(amount); // 센트 → "$12.99"
	},

	/** 화면 아래 짧은 안내 */
	toast(message) {
		let $t = $('.toast');
		if (!$t.length) {
			$t = $('<div class="toast"><div class="toast__inner"></div></div>').appendTo('body');
		}
		$t.find('.toast__inner').text(message);
		$t.addClass('is-visible');
		clearTimeout(TMM._toastTimer);
		TMM._toastTimer = setTimeout(() => $t.removeClass('is-visible'), 2400);
	},

	/** 주소창의 쿼리 값 꺼내기 (?category=firming) */
	param(name) {
		return new URLSearchParams(location.search).get(name);
	},
};

/* ---- 서버 없이 열었을 때 (file://) ---- */

/**
 * HTML 을 더블클릭해 열면 /api/** 를 부를 서버가 없다.
 * 이때는 요청을 보내지 않고 곧바로 404(= API 아직 없음)로 돌려준다.
 * 각 화면은 404 를 "더미 화면 유지"로 처리하므로 에러 없이 퍼블리싱 화면이 그대로 보인다.
 */
/*if (location.protocol === 'file:') {
	$.ajaxTransport('+*', function (options) {
		if (!/(^|\/)api\//.test(options.url)) return;
		return {
			send: function (headers, done) { setTimeout(() => done(404, 'Not Found'), 0); },
			abort: function () {},
		};
	});
}*/

/** 주소에서 파일 이름만 꺼낸다 (/a/b/shop.html?x=1 → shop.html) */
/** 모바일 메뉴에서 고른 배송 나라 (없으면 '') */
TMM.SHIP_TO_KEY = 'wha.shipTo';
TMM.shipTo = function () { try { return localStorage.getItem(TMM.SHIP_TO_KEY) || ''; } catch (e) { return ''; } };

/** 헤더 메뉴에서 지금 보는 곳 표시 (data-nav 값 : best · skin-care · sun-care · cleansing · brand) */
TMM.setNav = function (key) {
	$('.nav__link').removeClass('is-current').removeAttr('aria-current');
	if (key) $('.nav__link[data-nav="' + key + '"]').addClass('is-current').attr('aria-current', 'page');
};

function pageName(url) {
	return String(url || '').split(/[?#]/)[0].split('/').pop() || 'index.html';
}

/* ---- 헤더 동작 ---- */

function initHeader() {
	// 지금 보는 메뉴 표시 : 굵게 + 밑줄 (피그마 03 BRAND · 04 SHOP 헤더)
	//   Our Story → Brand, Shop 의 ?category= → 그 카테고리, ?sort=best → Best Sellers.
	//   상품 상세처럼 화면이 정하는 경우는 TMM.setNav('skin-care') 를 부른다.
	const page = pageName(location.pathname);
	if (page === 'our-story.html') TMM.setNav('brand');
	else if (page === 'shop.html') TMM.setNav(TMM.param('category') || (TMM.param('sort') === 'best' ? 'best' : ''));

	// 상단 띠배너 무료배송 금액 (배송비 정책 FREE_SHIPPING_OVER 와 같은 값. 기획안 표기 "$[XX]")
	const over = FREE_SHIPPING_OVER / 100;
	$('[data-free-shipping]').text('$' + (over % 1 ? over.toFixed(2) : over));

	// 띠배너 "10% off your first order" : 서버 환영 쿠폰 할인율. 쿠폰이 꺼져 있으면 그 부분을 숨긴다 (WBS 4.3.2)
	if ($('[data-topbar-welcome]').length && typeof func_ajax === 'function') {
		func_ajax({ url: '/api/coupon/welcome', type: 'GET', param: {}, success: function (w) {
			if (w && w.percent) $('[data-welcome-percent]').text(w.percent);
			else $('[data-topbar-welcome]').prop('hidden', true);
		}, error: function () { } });
	}

	// 모바일 메뉴
	const $drawer = $('#drawer');

	$(document).on('click', '[data-drawer-open]', () => {
		fillShipTo();
		// 아래 버튼 : 로그인했으면 "My account", 아니면 "Sign in" (피그마 02 MENU)
		$('[data-drawer-account]').text(listener_get_my_id() != null ? 'My account' : 'Sign in');
		$drawer.prop('hidden', false);
		requestAnimationFrame(() => $drawer.addClass('is-open'));
		$('body').addClass('no-scroll');
		$('[data-drawer-open]').attr('aria-expanded', 'true');
	});

	$(document).on('click', '[data-drawer-close]', closeDrawer);
	$(document).on('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

	function closeDrawer() {
		if ($drawer.prop('hidden')) return;
		$drawer.removeClass('is-open');
		$('body').removeClass('no-scroll');
		$('[data-drawer-open]').attr('aria-expanded', 'false');
		setTimeout(() => $drawer.prop('hidden', true), 300);
	}

	// 모바일 메뉴 아래 "Ship to" : 나라 목록(js/shipping.js)은 메뉴를 처음 열 때만 불러온다.
	// 고른 나라는 이 브라우저에 저장해 두고 결제 화면(checkout)의 기본 나라로 쓴다.
	function fillShipTo() {
		const $sel = $('[data-ship-to]');
		if (!$sel.length || $sel.children().length > 1) return;
		const fill = () => shipFillCountrySelect($sel, TMM.shipTo(), 'Country');
		if (typeof shipFillCountrySelect === 'function') fill();
		else $.ajax({ url: 'js/shipping.js', dataType: 'script', cache: true }).done(fill);
	}
	$(document).on('change', '[data-ship-to]', function () {
		try { localStorage.setItem(TMM.SHIP_TO_KEY, $(this).val() || ''); } catch (e) { }
	});

	// 헤더 검색창
	const $search = $('#header-search');
	$(document).on('click', '[data-search-toggle]', function () {
		const open = $search.prop('hidden');
		$search.prop('hidden', !open);
		$(this).attr('aria-expanded', String(open));
		if (open) $search.find('input').trigger('focus');
	});
	$search.find('input').val(TMM.param('q') || '');

	// 뉴스레터 제목의 할인율 : 서버 환영 쿠폰(WELCOME10) 값. 쿠폰이 꺼져 있으면 할인 문구 없이 (WBS 4.3.4)
	if ($('[data-news-title]').length) {
		func_ajax({ url: '/api/coupon/welcome', type: 'GET', param: {}, success: function (w) {
			$('[data-news-title]').text(w && w.code ? 'Get ' + w.percent + '% off your first order' : 'Join our newsletter');
		}, error: function () { } });
	}

	// 하단 구독란 (기획안 "Be The First To Discover…") : POST /api/subscriber (WBS 4.1.6)
	// 새로 구독하면 서버가 첫 주문 쿠폰 코드 메일을 보낸다 (WBS 4.3.4)
	// 이미 구독 중인 이메일도 같은 안내 (다른 사람이 구독 여부를 알 수 없게). 해지는 메일의 링크 → unsubscribe.html
	$(document).on('submit', '[data-newsletter]', function (e) {
		e.preventDefault();
		var $form = $(this), $in = $form.find('input[type=email]'), $btn = $form.find('[type=submit]');
		var email = $.trim($in.val() || '');
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { TMM.toast('Please enter a valid email address.'); $in.trigger('focus'); return; }
		$btn.prop('disabled', true);
		var _data = new Map();
		_data.url = '/api/subscriber'; _data.type = 'POST';
		_data.param = { email: email, source: pageName(location.pathname) };
		_data.success = function () {
			$in.val('');
			$btn.prop('disabled', false);
			TMM.toast($('[data-news-title]').text().indexOf('% off') > 0 ? 'Thanks for subscribing! If you\u2019re new here, your welcome code is on its way to your inbox.' : 'Thanks for subscribing! You can unsubscribe anytime from any of our emails.');
		};
		_data.error = function (xhr) {
			$btn.prop('disabled', false);
			TMM.toast(errorMessage(xhr, 'Could not sign you up. Please try again.'));
		};
		func_ajax(_data);
	});

	refreshCartCount();
}

/* ---- 장바구니 개수 ---- */

/* ==========================================================================
   장바구니

   서버에 장바구니 기능이 없어서 브라우저(localStorage)에 담아둔다.
   주문할 때 이 목록을 서버로 한 번에 보낸다.

   한 칸의 생김새:
     { productoptId, productId, qty, title, optTitle, img }

   ※ 가격과 재고는 일부러 저장하지 않는다.
     localStorage 는 손님이 마음대로 고칠 수 있는 곳이라, 거기 적힌 값을
     그대로 믿으면 "$14 짜리를 $1 로" 같은 일이 생긴다.
     그래서 화면에 보여줄 금액도, 결제할 금액도 매번 서버에서 가져온다
     (cartResolve). title/optTitle/img 는 그림을 먼저 그리기 위한 사본일 뿐,
     서버 값이 오면 덮어쓴다.
   ========================================================================== */

const CART_KEY = 'tmm_cart';

/** 화면에 보이는 주문번호 (WBS 4.4.4) : "WY" + (1000 + 순번), 예 WY1043. 서버 Purchase.getDisplayNo 와 같은 규칙 */
function orderNo(id) { return id == null || id === '' ? '' : 'WY' + (1000 + Number(id)); }

/** 옵션 이름 "30 ml × 2 | Duo" → 화면용 "30 ml × 2 · Duo" (관리자 옵션명 규칙 : 굵은 줄 | 작은 줄, WBS 4.1.4) */
function optLabel(t) { return String(t || '').split('|').map(function (x) { return x.trim(); }).filter(Boolean).join(' \u00b7 '); }

/** 장바구니 전체를 읽는다. 값이 깨져 있으면 빈 배열로 돌려준다. */
function cartGet() {
	try {
		const raw = localStorage.getItem(CART_KEY);
		const list = raw ? JSON.parse(raw) : [];
		return Array.isArray(list) ? list : [];
	} catch (e) {
		return [];
	}
}

/** 장바구니를 저장하고 헤더 뱃지를 갱신한다. */
function cartSet(list) {
	try {
		localStorage.setItem(CART_KEY, JSON.stringify(list || []));
	} catch (e) { /* 저장 공간이 막혀 있으면 조용히 넘어간다 */ }
	refreshCartCount();
}

/** 상품을 담는다. 같은 옵션이 이미 있으면 수량만 더한다.
    넘어온 값 중 저장할 것만 골라 담는다 — 가격·재고는 담지 않는다. */
function cartAdd(item) {
	const list = cartGet();
	const found = list.find(each => String(each.productoptId) === String(item.productoptId));
	if (found) {
		found.qty = Number(found.qty || 0) + Number(item.qty || 1);
	} else {
		list.push({
			productoptId : item.productoptId,
			productId    : item.productId,
			qty          : Number(item.qty || 1),
			title        : item.title || '',
			optTitle     : item.optTitle || '',
			img          : item.img || ''
		});
	}
	cartSet(list);
	return list;
}

/** 수량을 바꾼다. 0 이하로 내리면 빼낸다. */
function cartSetQty(productoptId, qty) {
	let list = cartGet();
	const n = Number(qty);
	if (n <= 0) return cartRemove(productoptId);
	list.forEach(each => {
		if (String(each.productoptId) === String(productoptId)) each.qty = n;
	});
	cartSet(list);
	return list;
}

/** 한 칸을 빼낸다. */
function cartRemove(productoptId) {
	const list = cartGet().filter(each => String(each.productoptId) !== String(productoptId));
	cartSet(list);
	return list;
}

/** 장바구니를 비운다. (주문이 끝나면 호출) */
function cartClear() {
	cartSet([]);
	// 장바구니 · 결제 화면에서 적용한 할인 코드도 같이 지운다 (cart.html / checkout.html)
	try { sessionStorage.removeItem('wha.coupon'); } catch (e) { }
}

/** 담긴 상품 개수(수량 합계) */
function cartCount() {
	return cartGet().reduce((sum, each) => sum + Number(each.qty || 0), 0);
}

/* ── 바로 구매 ────────────────────────────────────────────────────────────
   상품 화면의 "Buy it now" 는 장바구니를 거치지 않는다.
   고른 상품 하나만 따로 적어두고 checkout.html?buynow=1 로 보낸다.
   장바구니와 칸을 나눠야 바로 구매로 결제해도 장바구니가 지워지지 않는다.
   생김새는 장바구니 한 칸과 같다 (가격은 역시 저장하지 않는다).
   ---------------------------------------------------------------------- */

const BUYNOW_KEY = 'tmm_buynow';

/** 바로 구매할 상품을 적어둔다. 이전 것은 덮어쓴다. */
function buyNowSet(item) {
	try {
		localStorage.setItem(BUYNOW_KEY, JSON.stringify([{
			productoptId : item.productoptId,
			productId    : item.productId,
			qty          : Number(item.qty || 1),
			title        : item.title || '',
			optTitle     : item.optTitle || '',
			img          : item.img || ''
		}]));
	} catch (e) { /* 저장 공간이 막혀 있으면 조용히 넘어간다 */ }
}

/** 바로 구매 목록(0 또는 1칸). 깨져 있으면 빈 배열. */
function buyNowGet() {
	try {
		const raw = localStorage.getItem(BUYNOW_KEY);
		const list = raw ? JSON.parse(raw) : [];
		return Array.isArray(list) ? list : [];
	} catch (e) {
		return [];
	}
}

/** 결제가 끝나면 지운다. */
function buyNowClear() {
	try {
		localStorage.removeItem(BUYNOW_KEY);
	} catch (e) { }
}

/* ── 장바구니에 지금 값을 입혀 온다 (가격·재고는 서버가 정답) ──────────────
   GET /api/productopt/scrollList 는 로그인 없이도 부를 수 있어서
   비회원이 장바구니를 보는 경우에도 쓸 수 있다.
   담긴 상품의 productId 종류만큼만 부른다 (보통 1~3번).

   done(result) 로 돌려주는 것:
     items    각 칸에 price·countstock·lineTotal 과 상태 표시가 붙은 목록
     total    서버 가격으로 계산한 합계
     failed   서버에서 값을 못 받아온 경우 true  → 주문을 진행하면 안 된다
     orderable 전부 살아 있고 재고도 충분하면 true

   obj_list 를 넘기면 장바구니 대신 그 목록에 값을 입힌다 (바로 구매용).
   ---------------------------------------------------------------------- */
function cartResolve(done, obj_list) {
	const list = obj_list || cartGet();
	if (list.length === 0) {
		done({ items: [], total: 0, failed: false, orderable: false });
		return;
	}

	// 같은 상품의 옵션은 한 번에 받아온다
	const productIds = [];
	list.forEach(function (each) {
		const pid = String(each.productId);
		if (pid && pid !== 'undefined' && productIds.indexOf(pid) < 0) { productIds.push(pid); }
	});

	const optById = {};
	let waiting = productIds.length;
	let failed = false;

	if (waiting === 0) { build(); return; }

	productIds.forEach(function (pid) {
		const _data = new Map();
		_data.url  = '/api/productopt/scrollList';
		_data.type = 'GET';
		_data.param = { perpage: 100, orderby: 'id', orderway: 'ASC', cursor: null,
		                productId: pid, deleted: false };
		_data.success = function (rows) {
			(rows || []).forEach(function (r) { optById[String(r['id'])] = r; });
			step();
		};
		_data.error = function () { failed = true; step(); };
		func_ajax(_data);
	});

	function step() { if (--waiting <= 0) { build(); } }

	function build() {
		const items = list.map(function (each) {
			const row   = optById[String(each.productoptId)];
			const stock = row ? Number(row['countstock'] || 0) : 0;
			const price = row ? Number(row['price'] || 0) : 0;
			const origin = row ? Number(row['originprice'] || 0) : 0;   // 할인 전 가격 (판매가보다 클 때만)
			const qty   = Number(each.qty || 0);

			return {
				productoptId : each.productoptId,
				productId    : row ? row['productId'] : each.productId,
				qty          : qty,
				// 서버 값이 있으면 그것으로, 없으면 담을 때의 사본으로 그린다
				title        : (row && row['productTitle']) || each.title || 'Item',
				optTitle     : optLabel((row && row['title']) || each.optTitle || ''),
				img          : each.img || '',
				price        : price,
				originprice  : origin > price ? origin : null,
				countstock   : stock,
				exists       : !!row,          // 판매가 중단됐거나 지워진 상품인지
				enough       : !!row && qty <= stock && stock > 0,
				lineTotal    : price * qty
			};
		});

		const total = items.reduce(function (sum, i) { return i.exists ? sum + i.lineTotal : sum; }, 0);
		const orderable = !failed && items.length > 0 && items.every(function (i) { return i.enough; });

		done({ items: items, total: total, failed: failed, orderable: orderable });
	}
}

/* ── 별점 표시 ────────────────────────────────────────────────────────────
   서버는 상품에 avgreviewpoint(평균 별점)와 countreviewcmt(후기 수)를 같이 준다.
   ---------------------------------------------------------------------- */

/** 평균 별점을 별 다섯 개로. 반올림해서 채운다. (예: 4.4 → ★★★★☆) */
function starsText(avg) {
	const n = Math.round(Number(avg) || 0);
	let out = '';
	for (let i = 1; i <= 5; i++) { out += (i <= n) ? '\u2605' : '\u2606'; }
	return out;
}

/** 목록 카드에 한 줄로 넣을 문구. 후기가 없으면 빈 문자열. */
function ratingText(avg, count) {
	const c = Number(count) || 0;
	if (c <= 0) { return ''; }
	return starsText(avg) + ' ' + (Number(avg) || 0).toFixed(1) + ' (' + c + ')';
}

/* ── 내 회원번호 ──────────────────────────────────────────────────────────
   accessToken(JWT) 은 "xxx.yyy.zzz" 형태이고 가운데(yyy)에 {"id":4,...} 가
   들어 있다. 서버에 한 번 더 물어보지 않고 여기서 꺼내 쓴다.
   (관리자 화면은 common.js 를 안 불러서 js/admin.js 에 같은 함수가 따로 있다)
   ---------------------------------------------------------------------- */

/** 로그인한 내 회원번호. 로그인하지 않았거나 토큰이 이상하면 null. */
function listener_get_my_id() {
	try {
		var token = localStorage.getItem('accessToken') || '';
		var body = token.split('.')[1];
		if (!body) { return null; }
		var json = JSON.parse(decodeURIComponent(escape(atob(body.replace(/-/g, '+').replace(/_/g, '/')))));
		return json.id == null ? null : json.id;
	} catch (e) {
		return null;
	}
}

/* ── 결제 대기 주문 ───────────────────────────────────────────────────────
   스트라이프 결제창은 외부 사이트라, 다녀오는 동안 주문 정보를 들고 있을 곳이
   필요하다. 주문서에서 담아두고 결제 성공 화면(pub/sprite/success.html)에서
   꺼내 쓴 뒤 지운다.
   ---------------------------------------------------------------------- */

const PENDING_ORDER_KEY = 'tmm_pending_order';

/** 결제창으로 넘어가기 직전, 방금 만든 주문을 적어둔다. */
function pendingOrderSet(order) {
	try {
		localStorage.setItem(PENDING_ORDER_KEY, JSON.stringify(order || null));
	} catch (e) { /* 저장 공간이 막혀 있으면 조용히 넘어간다 */ }
}

/** 적어둔 주문을 읽는다. 없거나 깨져 있으면 null. */
function pendingOrderGet() {
	try {
		const raw = localStorage.getItem(PENDING_ORDER_KEY);
		const obj = raw ? JSON.parse(raw) : null;
		return (obj && obj.id) ? obj : null;
	} catch (e) {
		return null;
	}
}

/** 처리가 끝났으면 지운다. */
function pendingOrderClear() {
	try {
		localStorage.removeItem(PENDING_ORDER_KEY);
	} catch (e) { }
}

/* ── 실패 안내 문구 ───────────────────────────────────────────────────────
   서버가 요청을 거절하면 이유를 짧은 코드로 보낸다: 400 { code: "out of stock" }
   (서버 config/BadRequestAdvice.java · 코드는 각 서비스의 BadRequestException 문구)
   그 코드를 고객용 영어 문구로 바꾼다. 모르는 코드면 화면이 정한 기본 문구(fallback).

     errorMessage(xhr, 'Could not cancel this order. Please try again.')

   연결이 끊겼거나(0) 서버 오류(5xx)면 그 사실을 따로 안내한다.
   로그인 만료(401 · 406) · 권한 없음(403) 은 custom.js 의 func_ajax 가 먼저 처리한다.
   ---------------------------------------------------------------------- */

/* 프로모션 코드를 쓸 수 없는 이유 (서버 CouponServiceimpl.quote 의 reason) */
var COUPON_REASON = {
	login:        'Please sign in to use a promo code.',
	not_found:    'This code isn’t valid.',
	inactive:     'This code is no longer active.',
	not_started:  'This code isn’t active yet.',
	expired:      'This code has expired.',
	min_order:    'Your order no longer meets the minimum spend for this code.',
	sold_out:     'This code has reached its usage limit.',
	used:         'You’ve already used this code.',
	not_eligible: 'This code doesn’t apply to the items in your order.',
	first_order:  'This code is for your first order only.'
};

var ERROR_TEXT = {
	// 주문 · 결제
	'out of stock':      'Sorry, an item in your order has just sold out or doesn’t have enough stock left. Please update your order and try again.',
	'not for sale':      'An item in your order is no longer available. Please remove it and try again.',
	'coupon limit':      'This promo code has just reached its usage limit. Please remove it and try again.',
	'no items':          'Your order is empty. Please add an item and try again.',
	'already paid':      'This order has already been paid. Please check My Account.',
	'already processed': 'This order has already been processed. Please check My Account.',
	'checkout started':  'This order is already being paid for. Please check My Account.',
	'name, phone, address required': 'Please fill in your name, phone number and address.',
	'email':             'Please enter a valid email address.',
	// 취소 · 환불 · 반품
	'already shipped':   'This order has already shipped, so it can’t be cancelled. Once it arrives, you can request a return from My Account.',
	'cannot refund':     'This order can’t be cancelled online. Please contact us and we’ll help.',
	'return period over':'The return period for this order has ended. Please contact us if you need help.',
	'reason required':   'Please tell us the reason for the return.',
	// 후기
	'not paid':          'You can only review items from a completed order.',
	'reviewpoint 1~5':   'Please choose a rating from 1 to 5 stars.',
	// 뉴스레터
	'too many':          'Too many attempts. Please wait a few minutes and try again.',
	'unsubscribe link':  'This unsubscribe link is not valid. Please use the link in our latest email, or contact us.',
	// 배송지 (내 계정 > Addresses)
	'address limit':     'You can save up to 10 addresses. Please delete one first.',
	'address required':  'Please fill in first name, country, street address, city and phone number.',
	'address too long':  'One of the address fields is too long. Please shorten it.',
	'country':           'Please choose a country.',
	// 계정
	'email exists':      'That email is already registered. Try signing in instead.',
	'now password':      'Your current password is incorrect.',
	'password 8+':       'Your new password must be at least 8 characters.'
};

function errorMessage(xhr, fallback) {
	var status = xhr ? Number(xhr.status) : 0;
	if (status === 0) {
		return 'We couldn’t reach our server. Please check your internet connection and try again.';
	}
	if (status >= 500) {
		return 'Something went wrong on our side. Please try again in a moment.';
	}
	var code = (xhr.responseJSON && typeof xhr.responseJSON.code === 'string') ? xhr.responseJSON.code : '';
	if (ERROR_TEXT[code]) { return ERROR_TEXT[code]; }
	// "coupon expired" 처럼 쿠폰 이유가 붙어 오는 경우
	if (code.indexOf('coupon ') === 0 && COUPON_REASON[code.substring(7)]) { return COUPON_REASON[code.substring(7)]; }
	// "cannot change 350 to 500" : 그 사이에 주문 상태가 바뀌었다
	if (code.indexOf('cannot change') === 0) {
		return 'This order’s status has changed. Please refresh the page to see the latest.';
	}
	return fallback;
}

/* ── 상품 카드 (피그마 기획안 카드) ─────────────────────────────────────────
   상품 목록(shop.html) · 메인 베스트셀러(index.html) 가 같이 쓴다. 모양은 css/components.css 의 .shop-card
   서버 목록(GET /api/product/scrollList)의 상품 한 건에 카드용 값을 붙인다. */
var shopCardItems = {};   // 상품 번호 → 카드에 그린 상품 (담기 버튼용)

function shopCardPrepare(each) {
	var min = Number(each['minPrice'] || 0), origin = Number(each['minOriginprice'] || 0);
	each.originprice = origin > min ? origin : null;            // 할인 전 가격 (판매가보다 클 때만 취소선)
	each.range       = Number(each['maxPrice'] || 0) > min;      // 옵션마다 가격이 다르면 "~"
	each.soldOut     = Number(each['countopt'] || 0) === 0 || Number(each['countstock'] || 0) <= 0;
	each.tagList     = String(each['tags'] || '').split(/\s+/).map(function (t) { return t.replace(/^#/, ''); }).filter(Boolean);
	shopCardItems[each['id']] = each;
	return each;
}

/* 카드의 "Add to cart" : 옵션이 하나뿐인 상품만 (여럿이면 버튼이 상세 화면 링크). 수량 1개.
   가격은 담지 않는다. 장바구니 · 결제 화면이 매번 서버에서 받는다 (cartResolve) */
function listener_card_add(id) {
	var p = shopCardItems[id];
	if (!p) { location.href = 'product.html?id=' + encodeURIComponent(id); return; }
	// 옵션이 여럿이면(Single · Duo · Routine Set) 피그마 카드처럼 첫 번째 옵션(기본 용량)을 바로 담는다
	if (!p['optId']) {
		func_ajax({ url: '/api/productopt/scrollList', type: 'GET', param: { perpage: 50, orderby: 'id', orderway: 'ASC', cursor: null, productId: p['id'], deleted: false },
			success: function (rows) {
				var o = (rows || []).filter(function (r) { return Number(r['countstock'] || 0) > 0; })[0];
				if (!o) { location.href = 'product.html?id=' + encodeURIComponent(id); return; }
				var t = String(o['title'] || ''), k = t.indexOf('|');
				cartAdd({ productoptId: o['id'], productId: p['id'], title: p['title'], optTitle: optLabel(t), img: p['img'] || '', qty: 1 });
				TMM.openMiniCart();
			},
			error: function () { location.href = 'product.html?id=' + encodeURIComponent(id); } });
		return;
	}
	cartAdd({
		productoptId : p['optId'],
		productId    : p['id'],
		title        : p['title'],
		optTitle     : p['optTitle'] || '',
		img          : p['img'] || '',
		qty          : 1
	});
	TMM.openMiniCart();   // 담으면 미니카트가 열린다 (피그마 07-1 : 담기 즉시 오른쪽 슬라이드)
}

/* 카드의 찜 하트 : POST /api/productlike/toggle */
function listener_toggle_productlike(obj_id) {
	// 체크박스가 지금 어떤 상태인지 = 사용자가 만들려는 상태
	var $box = $('#input_productlike_' + obj_id);
	var wantLike = $box.prop('checked');
	if (!listener_is_login()) {
		TMM.toast('Please sign in first.');
		$box.prop('checked', false);
		return false;
	}
	var _data = new Map();
	_data.url  = '/api/productlike/toggle';
	_data.type = 'POST';
	// 이름은 toggle 이지만 서버는 스스로 뒤집지 않는다. way 를 안 보내면 false(취소) 로 처리된다.
	_data.param = { productId: obj_id, way: wantLike };
	_data.success = function () { };
	_data.error = function (xhr) {
		// 실패하면 체크 상태를 되돌린다
		$box.prop('checked', !wantLike);
		TMM.toast(errorMessage(xhr, 'Could not update your wishlist. Please try again.'));
	};
	func_ajax(_data);
}

/* ── 배송비 ───────────────────────────────────────────────────────────────
   상품 금액이 $50 이상이면 무료, 미만이면 $5. 나라와 상관없이 같다.
   ※ 실제 결제 금액은 서버가 정한다 (PaymentServiceimpl.checkoutPurchase, application.yaml 의 app.shipping).
     여기 값은 화면에 미리 보여주기 위한 사본이라, 정책을 바꾸면 두 곳을 함께 바꿔야 한다.
   ---------------------------------------------------------------------- */
var SHIPPING_FEE = 500;            // 센트 ($5.00)  ← 서버 값으로 덮어쓴다 (아래 loadShippingPolicy)
var FREE_SHIPPING_OVER = 5000;     // 센트 ($50.00)

/* 배송비 정책 (WBS 4.4.2) : 서버 GET /api/shipping/policy 가 정답 (application.yaml app.shipping 하나만 바꾸면 된다).
   이번 방문 동안은 sessionStorage 에 두고 바로 쓰고, 서버 값이 다르면 띠배너 · 미니카트 · 장바구니를 다시 그린다 ('wha:shipping' 이벤트) */
(function () {
	try { var c = JSON.parse(sessionStorage.getItem('wha.shipping') || 'null'); if (c && c.fee != null) { SHIPPING_FEE = c.fee; FREE_SHIPPING_OVER = c.freeOver; } } catch (e) { }
})();
function loadShippingPolicy() {
	if (typeof baseUrlForAjax === 'undefined') { return; }
	$.ajax({ url: baseUrlForAjax + '/api/shipping/policy', type: 'GET', cache: false }).done(function (p) {
		if (!p || p.fee == null) { return; }
		var changed = p.fee !== SHIPPING_FEE || p.freeOver !== FREE_SHIPPING_OVER;
		SHIPPING_FEE = p.fee; FREE_SHIPPING_OVER = p.freeOver;
		try { sessionStorage.setItem('wha.shipping', JSON.stringify(p)); } catch (e) { }
		var over = FREE_SHIPPING_OVER / 100;
		$('[data-free-shipping]').text('$' + (over % 1 ? over.toFixed(2) : over));
		$('[data-ship-fee]').text(usd(SHIPPING_FEE));
		if (changed) { $(document).trigger('wha:shipping'); }
	});
}

/** 상품 금액에 붙는 배송비 */
function shippingFor(subtotal) {
	return (subtotal <= 0 || subtotal >= FREE_SHIPPING_OVER) ? 0 : SHIPPING_FEE;
}

/** 주문 요약의 Subtotal / Shipping / Total 과 무료 배송 안내를 채운다 (cart, checkout) */
function renderOrderSummary(subtotal) {
	var shipping = shippingFor(subtotal);
	$('[data-subtotal]').text(usd(subtotal));
	$('[data-shipping]').text(shipping > 0 ? usd(shipping) : 'Free');
	$('[data-total]').text(usd(subtotal + shipping));

	var left = FREE_SHIPPING_OVER - subtotal;
	$('[data-free-ship-note]').text(
		subtotal <= 0 ? 'Free shipping on orders over ' + usd(FREE_SHIPPING_OVER) + '.'
		: left > 0    ? 'Add ' + usd(left) + ' more for free shipping.'
		:               'You’ve got free shipping!');
}

/** 헤더의 장바구니 뱃지를 지금 담긴 개수로 갱신한다. */
function refreshCartCount() {
	setCartCount(cartCount());
}

function setCartCount(count) {
	const n = Number(count) || 0;
	$('[data-cart-count]').text(n).prop('hidden', n === 0);
}

/* ── 미니카트 (피그마 07-1 CART DRAWER, WBS 3.1.4) ───────────────────────────
   상품을 담으면(TMM.openMiniCart) · 헤더 장바구니 아이콘 · 플로팅 장바구니 버튼을 누르면 오른쪽에서 열린다.
   마크업은 component/header.html 의 #minicart, 모양은 css/layout.css 의 .minicart.
   담긴 목록은 장바구니와 같은 곳(cartGet)이고, 가격 · 재고는 열 때마다 서버에서 받는다 (cartResolve).
   "Add to your routine" 은 장바구니에 없는 상품 하나 : 베스트(bestseller) 먼저, 없으면 등록 순서.
     관리자가 추천 상품을 지정하는 기능은 WBS 4.1.5 에서 붙인다.
   ---------------------------------------------------------------------- */
var miniCartProducts = null;   // 상품 번호 → 상품 (사진 · 추천용, 한 번만 받는다)

function miniCartLoadProducts(done) {
	if (miniCartProducts) { done(); return; }
	func_ajax({ url: '/api/product/scrollList', type: 'GET',
		param: { perpage: 60, orderby: 'id', orderway: 'ASC', cursor: null, deleted: false },
		success: function (list) {
			miniCartProducts = {};
			(list || []).forEach(function (p) { miniCartProducts[String(p.id)] = shopCardPrepare(p); });
			done();
		},
		error: function () { miniCartProducts = {}; done(); } });
}

TMM.openMiniCart = function () {
	var $mc = $('#minicart');
	if (!$mc.length) { location.href = 'cart.html'; return; }   // 미니카트가 없는 화면은 장바구니로
	$mc.prop('hidden', false);
	requestAnimationFrame(function () { $mc.addClass('is-open'); });
	$('body').addClass('no-scroll');
	miniCartRender();
};

TMM.closeMiniCart = function () {
	var $mc = $('#minicart');
	if (!$mc.length || $mc.prop('hidden')) { return; }
	$mc.removeClass('is-open');
	$('body').removeClass('no-scroll');
	setTimeout(function () { $mc.prop('hidden', true); }, 300);
};

function miniCartRender() {
	miniCartLoadProducts(function () {
		cartResolve(function (res) {
			var $list = $('[data-mc-list]').empty();
			var subtotal = 0, count = 0, inCart = {};
			res.items.forEach(function (it) {
				inCart[String(it.productId)] = 1;
				count += Number(it.qty || 0);
				if (it.exists) { subtotal += it.lineTotal; }
				var p = miniCartProducts[String(it.productId)] || {};
				var max = it.exists ? Math.max(Number(it.countstock || 0), 1) : 0;
				var $li = $('<li class="minicart__item">').attr('data-opt', it.productoptId);
				$li.append($('<a class="minicart__media">').attr('href', 'product.html?id=' + encodeURIComponent(it.productId))
					.append($('<img>').attr({ src: it.img || p['img'] || 'data:,', alt: '', width: 84, height: 84 })));
				var $info = $('<div class="minicart__info">');
				$info.append($('<p class="minicart__row">')
					.append($('<a class="minicart__name">').attr('href', 'product.html?id=' + encodeURIComponent(it.productId)).text(it.title))
					.append($('<span class="minicart__price">').text(it.exists ? usd(it.lineTotal) : '—')));
				$info.append($('<p class="minicart__opt">').text(it.optTitle || p['composition'] || ''));
				if (!it.exists) { $info.append($('<p class="minicart__warn">').text('No longer available.')); }
				else if (!it.enough) { $info.append($('<p class="minicart__warn">').text(it.countstock > 0 ? 'Only ' + it.countstock + ' left.' : 'Sold out.')); }
				var $qty = $('<div class="minicart__qty">')
					.append($('<button type="button" aria-label="Decrease quantity">').attr('data-mc-qty', -1).text('−'))
					.append($('<span>').text(it.qty))
					.append($('<button type="button" aria-label="Increase quantity">').attr('data-mc-qty', 1).prop('disabled', it.exists && it.qty >= max).text('+'));
				$info.append($('<div class="minicart__row minicart__row--end">').append($qty)
					.append($('<button type="button" class="minicart__remove">').attr('data-mc-remove', it.productoptId).text('Remove')));
				$li.append($info);
				$list.append($li);
			});

			$('[data-mc-count]').text(count);
			setCartCount(count);
			$('[data-mc-empty]').prop('hidden', res.items.length > 0);
			$('[data-mc-subtotal]').text(usd(subtotal) + ' USD');
			var left = FREE_SHIPPING_OVER - subtotal;
			$('[data-mc-free-text]').text(left > 0 ? 'You’re ' + usd(left) + ' away from free shipping.' : 'You’ve got free shipping!');
			$('[data-mc-free-bar]').css('width', Math.min(100, Math.round(subtotal / FREE_SHIPPING_OVER * 100)) + '%');
			$('[data-mc-checkout]').toggleClass('is-disabled', !res.orderable).attr('aria-disabled', String(!res.orderable));

			// Add to your routine : 장바구니에 없고 바로 담을 수 있는(옵션 하나) 상품
			var pick = Object.keys(miniCartProducts).map(function (k) { return miniCartProducts[k]; })
				.filter(function (p) { return !inCart[String(p.id)] && !p.soldOut && p['optId']; })
				.sort(function (a, b) { return (b['bestseller'] ? 1 : 0) - (a['bestseller'] ? 1 : 0) || a.id - b.id; })[0];
			$('[data-mc-upsell]').prop('hidden', !pick || res.items.length === 0);
			if (pick) {
				$('[data-mc-upsell-img]').attr({ src: pick['img'] || 'data:,', alt: '' });
				$('[data-mc-upsell-name]').text(pick['title'] || '');
				$('[data-mc-upsell-price]').text(usd(pick['minPrice'] || 0));
				$('[data-mc-upsell-add]').attr('data-pid', String(pick.id));
			}
		});
	});
}

function initMiniCart() {
	if (!$('#minicart').length) { return; }
	var page = pageName(location.pathname);
	// 헤더 장바구니 아이콘 : 장바구니 · 결제 화면이 아니면 미니카트를 연다
	if (page !== 'cart.html' && page !== 'checkout.html') {
		$(document).on('click', '.header__cart', function (e) { e.preventDefault(); TMM.openMiniCart(); });
	} else {
		$('.float-btn--cart').prop('hidden', true);   // 장바구니 · 결제 화면에서는 플로팅 장바구니를 숨긴다
	}
	$(document).on('click', '[data-minicart-open]', function () { TMM.openMiniCart(); });
	$(document).on('click', '[data-minicart-close]', TMM.closeMiniCart);
	$(document).on('keydown', function (e) { if (e.key === 'Escape') { TMM.closeMiniCart(); } });
	$(document).on('click', '[data-mc-qty]', function () {
		var $li = $(this).closest('[data-opt]');
		var now = Number($li.find('.minicart__qty span').text() || 0);
		cartSetQty($li.attr('data-opt'), now + Number($(this).attr('data-mc-qty')));
		miniCartRender();
	});
	$(document).on('click', '[data-mc-remove]', function () { cartRemove($(this).attr('data-mc-remove')); miniCartRender(); });
	$(document).on('click', '[data-mc-upsell-add]', function () {
		var p = miniCartProducts && miniCartProducts[$(this).attr('data-pid')];
		if (!p) { return; }
		cartAdd({ productoptId: p['optId'], productId: p['id'], title: p['title'], optTitle: p['optTitle'] || '', img: p['img'] || '', qty: 1 });
		miniCartRender();
	});
	$(document).on('click', '[data-mc-checkout].is-disabled', function (e) {
		e.preventDefault();
		TMM.toast('Please review your cart. An item is sold out or no longer available.');
		location.href = 'cart.html';
	});

	// 플로팅 "맨 위로" : 한 화면 이상 내려가면 보인다
	var $top = $('[data-scroll-top]');
	$(window).on('scroll', function () { $top.prop('hidden', window.scrollY < 400); });
	$top.on('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
}

/* ---- 카테고리 ---- */

/**
 * 카테고리는 서버(GET /api/category/list)가 정한다. 관리자 "카테고리 · 검색" 화면에서 바꾼다.
 *   { code: 100, title: "Firming", slug: "firming" } — 상품의 cate 가 code, 주소는 shop.html?category=slug
 * 같은 탭 안에서는 5분 동안 sessionStorage 에 기억해 페이지마다 다시 묻지 않는다.
 * 서버를 못 부르면(custom.js 가 없는 페이지 등) 화면에 적힌 기본 메뉴를 그대로 둔다.
 */
TMM.CATEGORY_KEY = 'tmm_categories';
TMM.categories = function (done) {
	try {
		const raw = sessionStorage.getItem(TMM.CATEGORY_KEY);
		const saved = raw ? JSON.parse(raw) : null;
		if (saved && Date.now() - saved.at < 5 * 60 * 1000) { done(saved.list); return; }
	} catch (e) { }

	if (typeof baseUrlForAjax === 'undefined') { done(null); return; }
	$.ajax({ url: baseUrlForAjax + '/api/category/list', type: 'GET', cache: false })
		.done(function (list) {
			list = (list || []).filter(function (c) { return c && !c.deleted; });
			try { sessionStorage.setItem(TMM.CATEGORY_KEY, JSON.stringify({ at: Date.now(), list: list })); } catch (e) { }
			done(list);
		})
		.fail(function () { done(null); });
};

/** 상단 Shop 메뉴 · 모바일 메뉴 · 하단 Shop 목록의 카테고리 줄을 서버 목록으로 다시 그린다
 *  메뉴 목록만 바꾼다. (예전에는 모든 ul 을 뒤져서 홈 화면의 카테고리 사진 카드까지 글자 링크로 바뀌었다) */
function renderCategoryMenus(list) {
	if (!list || list.length === 0) { return; }
	$('[data-category-menu]').each(function () {   // 피그마 메뉴 · 푸터는 고정 목록이라 대상 없음 (필요한 목록에만 data-category-menu)
		const $ul = $(this);
		const $old = $ul.children('li').filter(function () {
			return $(this).children('a').length === 1 && /^shop\.html\?category=/.test($(this).children('a').attr('href') || '');
		});
		if ($old.length === 0) { return; }
		const $at = $old.first();
		list.forEach(function (c) {
			$('<li>').append($('<a>').attr('href', 'shop.html?category=' + encodeURIComponent(c.slug)).text(c.title)).insertBefore($at);
		});
		$old.remove();
	});
}

/* ---- 방문 통계 (Google Analytics 4) ---- */

/**
 * 방문자 수 · 유입 경로 · 전환율은 GA4 로 본다 (관리자 "통계 분석" 화면에서 GA 로 가는 링크).
 * GA4 속성의 측정 ID("G-" 로 시작)를 아래에 넣으면 고객 화면 모든 페이지에 붙는다. 비워 두면 아무것도 하지 않는다.
 * 관리자 화면(admin/)은 이 파일을 쓰지 않아 집계되지 않는다.
 */
// WHA' YUNSUL GA4 측정 ID (WBS 2.2.5). WHA 속성을 만들기 전이라 비워 둔다 → 비어 있으면 집계하지 않는다.
// 예전 값 G-1YZC5E33D0 은 amocosplus 속성이라 WHA 방문이 amocosplus 통계에 섞여서 뺐다 (12/1).
// (넣을 때는 관리자 "통계 분석" 화면 admin/admin_analytics.html 의 안내 문구 속 측정 ID 도 같이)
TMM.GA_MEASUREMENT_ID = '';

function initAnalytics() {
	const id = TMM.GA_MEASUREMENT_ID;
	// 내 컴퓨터에서 개발할 때(localhost)는 집계하지 않는다 (실제 방문 통계에 섞이지 않게)
	if (!/^G-[A-Z0-9]+$/.test(id) || location.protocol === 'file:'
		|| location.hostname === 'localhost' || location.hostname === '127.0.0.1') { return; }
	window.dataLayer = window.dataLayer || [];
	window.gtag = function () { window.dataLayer.push(arguments); };
	window.gtag('js', new Date());
	window.gtag('config', id);
	const s = document.createElement('script');
	s.async = true;
	s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
	document.head.appendChild(s);
}

/* ---- 사업자 정보 ───────────────────────────────────────────────────────
   모든 화면 하단(사업자 정보 줄)과 연락처 · 약관 · 개인정보 페이지의 연락처에 나온다.
   클라이언트에게 받은 값을 여기에만 넣으면 된다 (영문으로).
   빈 값('')인 항목은 보이지 않고, 모두 비어 있으면 하단 사업자 정보 줄이 통째로 숨는다.
   ※ 한국 사업자가 온라인으로 팔면 상호 · 대표자 · 사업자등록번호 · 통신판매업 신고번호 ·
     주소 · 전화 · 이메일 · 개인정보 보호책임자 · 호스팅 제공자를 화면에 표시해야 한다 (전자상거래법).
   ---------------------------------------------------------------------- */
// 클라이언트 국문 사이트 하단 정보 기준 (12/2, WBS 5.1.4). 푸터(component/footer.html)에도 같은 값이 적혀 있다.
TMM.BUSINESS = {
	company:        'OKI Co., Ltd. (주식회사 오키)',        // 상호 (WHA' YUNSUL 브랜드 운영사, 12/2 확인)
	ceo:            'Yunseol Lee',                        // 대표자
	bizNo:          '415-88-00608',                       // 사업자등록번호
	mailOrderNo:    '2017-전주덕진-0096',                 // 통신판매업 신고번호
	address:        '1F Oki Building, 3 Palbok 1-gil, Deokjin-gu, Jeonju-si, Jeollabuk-do 54883, Korea',   // 사업장 주소
	phone:          '1599-7537',                          // 고객센터 전화
	email:          'wha@whayunsul.com',                  // 고객센터 이메일
	privacyOfficer: 'Hanseon Yoo (mbo2017@daum.net)',   // 개인정보 보호책임자 (유한선)
	hosting:        'Vercel Inc., Amazon Web Services, Inc.'    // 호스팅 제공자 (화면 Vercel · 서버 AWS)
};
var BUSINESS_FIELDS = [
	['company', 'Company'], ['ceo', 'CEO'], ['bizNo', 'Business Registration No.'],
	['mailOrderNo', 'Mail-order Sales Registration No.'], ['address', 'Address'],
	['phone', 'Phone'], ['email', 'Email'], ['privacyOfficer', 'Privacy Officer'], ['hosting', 'Hosting']
];
function businessValue(key, text) {
	if (key === 'email') { return $('<a>').attr('href', 'mailto:' + text).text(text); }
	if (key === 'phone') { return $('<a>').attr('href', 'tel:' + text.replace(/[^+\d]/g, '')).text(text); }
	return document.createTextNode(text);
}
function renderBusinessInfo() {
	var b = TMM.BUSINESS;
	var filled = BUSINESS_FIELDS.filter(function (f) { return $.trim(b[f[0]] || '') !== ''; });

	// 하단 사업자 정보 줄
	var $info = $('[data-business-info]').empty();
	filled.forEach(function (f) {
		$info.append($('<span>')
			.append($('<span class="footer__biz-label">').text(f[1] + ' '))
			.append(businessValue(f[0], $.trim(b[f[0]]))));
	});
	$info.prop('hidden', filled.length === 0);

	// 연락처 한 줄 (이메일 · 전화). 둘 다 없으면 숨긴다.
	var $contact = $('[data-business-contact]').empty();
	['email', 'phone'].forEach(function (key) {
		var v = $.trim(b[key] || '');
		if (!v) { return; }
		if ($contact.children().length) { $contact.append(document.createTextNode(' · ')); }
		$contact.append(businessValue(key, v));
	});
	$contact.prop('hidden', !$.trim(b.email || '') && !$.trim(b.phone || ''));

	// 약관 등에 나오는 회사 이름 (없으면 WHA' YUNSUL)
	$('[data-business-name]').text($.trim(b.company || '') || 'WHA\' YUNSUL');
}

/* ---- 시작 ---- */

$(function () {
	initHeader();
	initMiniCart();
	loadShippingPolicy();
	$(document).on('wha:shipping', function () { if (!$('#minicart').prop('hidden')) { miniCartRender(); } });
	TMM.categories(renderCategoryMenus);
	initAnalytics();
	renderBusinessInfo();
});
