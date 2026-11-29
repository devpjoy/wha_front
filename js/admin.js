/* ==========================================================================
   관리자 화면 공통 스크립트
   여러 화면에서 되풀이되는 것만 담는다. 화면 하나에만 필요한 동작은
   그 화면의 <script> 안에 둔다.

     1) 공통 컴포넌트(사이드바·상단바) 불러오기
     2) 현재 메뉴 표시 · 모바일 드로어 · 로그인 확인 · 상단바 정보
     3) 목록 화면 공통 — 전체선택 체크박스, 선택 건수
     4) 확인 대화상자 / 토스트 / 폼 전송 도우미
   ========================================================================== */

var TMA = {

	/* 화면 여러 곳에서 쓰는 값 포맷 */
	money: function (v) { return usd(v); }, // 센트 → "$12.99" (assets/default/custom.js)
	num: function (v) { return Number(v || 0).toLocaleString('ko-KR'); },
	param: function (name) { return new URLSearchParams(location.search).get(name); },

	/* 짧은 안내 */
	toast: function (msg) {
		$('.toast-a').remove();
		$('<div class="toast-a" role="status">').text(msg).appendTo('body')
			.delay(2200).fadeOut(200, function () { $(this).remove(); });
	},

	/*
	 * 되돌릴 수 없는 작업 전 확인.
	 * opts: { title, desc, confirmText, danger, reason }
	 *   reason: true 면 사유 입력을 필수로 받는다(환불·강제탈퇴 등).
	 * done(reason) 은 사용자가 확정했을 때만 호출된다.
	 */
	confirm: function (opts, done) {
		var o = opts || {};
		var $box = $(
			'<div class="modal" role="dialog" aria-modal="true">' +
				'<div class="modal__box">' +
					'<h2 class="modal__title"></h2>' +
					'<p class="modal__desc"></p>' +
					(o.reason
						? '<div class="f"><label class="f__label" for="modal-reason">사유 <span class="req">*</span></label>' +
						  '<input class="in" id="modal-reason" type="text" placeholder="사유를 입력해 주세요."></div>' +
						  '<p class="f__err" data-modal-err hidden>사유를 입력해 주세요.</p>'
						: '') +
					'<div class="modal__btns">' +
						'<button type="button" class="btn-a" data-modal-no>돌아가기</button>' +
						'<button type="button" class="btn-a btn-a--danger" data-modal-yes></button>' +
					'</div>' +
				'</div>' +
			'</div>');

		$box.find('.modal__title').text(o.title || '진행할까요?');
		$box.find('.modal__desc').text(o.desc || '');
		$box.find('[data-modal-yes]').text(o.confirmText || '확정');
		$box.appendTo('body');
		$box.find('#modal-reason, [data-modal-no]').first().trigger('focus');

		function close() { $box.remove(); $(document).off('keydown.modal'); }

		$box.on('click', '[data-modal-no]', close);
		$box.on('click', function (e) { if (e.target === this) close(); });
		$(document).on('keydown.modal', function (e) { if (e.key === 'Escape') close(); });

		$box.on('click', '[data-modal-yes]', function () {
			var reason = $box.find('#modal-reason').val();
			if (o.reason && !$.trim(reason || '')) {
				$box.find('[data-modal-err]').prop('hidden', false);
				$box.find('#modal-reason').addClass('is-bad').trigger('focus');
				return;
			}
			close();
			if (typeof done === 'function') done($.trim(reason || ''));
		});
	},

	/*
	 * 폼 하나를 JSON 으로 서버에 보낸다.
	 * 전송 중에는 버튼을 잠가 중복 제출을 막는다.
	 */
	submit: function ($form, method, url, done) {
		var $btn = $form.find('[type=submit]').first();
		var label = $btn.text();
		var payload = {};

		$.each($form.serializeArray(), function (i, f) { payload[f.name] = f.value; });
		// 체크박스는 serializeArray 가 꺼진 상태를 빠뜨리므로 따로 채운다
		$form.find('input[type=checkbox][name]').each(function () {
			payload[this.name] = this.checked;
		});

		$btn.prop('disabled', true).text('저장 중…');

		return $.ajax({ url: url, method: method, contentType: 'application/json', data: JSON.stringify(payload) })
			.done(function (res) {
				TMA.toast('저장했습니다.');
				if (typeof done === 'function') done(res);
			})
			.fail(function (xhr) {
				var msg = (xhr.responseJSON && xhr.responseJSON.message) || '저장하지 못했습니다. 입력한 내용은 유지됩니다.';
				TMA.toast(msg);
			})
			.always(function () { $btn.prop('disabled', false).text(label); });
	},

	/* 관리자 활동 기록 한 줄을 사람이 읽는 말로 : { target: "상품", action: "수정" }
	   서버는 요청 주소(path)와 방식(method)만 남긴다 (AdminlogFilter). */
	LOG_TARGET: {
		product: "상품", productopt: "상품 옵션", productoptstock: "재고", productimg: "상품 사진",
		purchase: "주문", purchasedetail: "주문 상품 · 후기", payment: "결제", coupon: "쿠폰", category: "카테고리",
		popup: "팝업 · 배너", notice: "공지사항", faq: "FAQ", qna: "문의", productcmt: "상품 댓글", productlike: "좋아요",
		user: "회원", permission: "권한", permissionuser: "권한 회원", permissiondetail: "권한 상세",
		purchasedetailimg: "후기 사진", productcmtimg: "댓글 사진", qnaimg: "문의 사진", alarm: "알림", invite: "초대"
	},
	logLabel: function (row) {
		var path = String(row.path || ""), m = String(row.method || "");
		var target = TMA.LOG_TARGET[row.target] || row.target || "—";
		var action = m === "POST" ? "등록" : m === "DELETE" ? "삭제" : "수정";
		if (/\/process$/.test(path))        { action = "상태 변경"; }
		else if (/\/refund$/.test(path))    { action = "결제 취소 · 환불"; }
		else if (/\/block$/.test(path))     { action = "차단 · 해제"; }
		else if (/\/sequence$/.test(path))  { action = "순서 변경"; }
		else if (/\/review$/.test(path))    { action = "후기 작성"; }
		else if (/\/list$/.test(path) && m === "DELETE") { action = "일괄 삭제"; }
		else if (/\/checkout\//.test(path)) { action = "결제창 만들기"; }
		return { target: target, action: action };
	},

	/* 카테고리 select 채우기 : GET /api/category/list (관리자는 숨긴 것도 받는다)
	   첫 번째 option(빈 값 "전체" · "선택하세요" 등)은 두고 나머지를 서버 목록으로 바꾼 뒤 done().
	   서버를 못 부르면 화면에 적힌 option 을 그대로 두고 done(). */
	categorySelect: function ($sels, done) {
		var _data = new Map();
		_data.url  = '/api/category/list';
		_data.type = 'GET';
		_data.success = function (list) {
			$sels.each(function () {
				var $s = $(this), cur = $s.val();
				$s.find('option').not(':first').remove();
				// 하위 카테고리는 상위 바로 아래에 "Skin Care › Toners" 로 (WBS 4.1.2)
				var byCode = {};
				(list || []).forEach(function (c) { byCode[c.code] = c; });
				var ordered = [];
				(list || []).filter(function (c) { return !c.parent; }).forEach(function (top) {
					ordered.push(top);
					(list || []).filter(function (c) { return c.parent === top.code; }).forEach(function (sub) { ordered.push(sub); });
				});
				(list || []).forEach(function (c) { if (ordered.indexOf(c) < 0) ordered.push(c); });
				ordered.forEach(function (c) {
					var up = c.parent && byCode[c.parent];
					$s.append($('<option>').val(c.code).text((up ? up.title + ' \u203a ' : '') + c.title + (c.deleted ? ' (숨김)' : '')));
				});
				$s.val(cur);
			});
			if (typeof done === 'function') done(list);
		};
		_data.error = function () { if (typeof done === 'function') done(null); };
		func_ajax(_data);
	}
};

/* ---- 0) 서버 없이 열었을 때 (file://) ------------------------------------ */

/*
 * HTML 을 더블클릭해 열면 /api/** 를 부를 서버가 없다.
 * 이때는 요청을 보내지 않고 곧바로 404(= API 아직 없음)로 돌려준다.
 * 각 화면은 404 를 "더미 화면 유지"로 처리하므로 에러 토스트 없이 퍼블리싱 화면이 보인다.
 */
var TMA_OFFLINE = location.protocol === 'file:';

if (TMA_OFFLINE) {
	$.ajaxTransport('+*', function (options) {
		// 절대 주소(http://localhost:8080/...)는 진짜 서버를 부르는 것이므로 가로채지 않는다
		if (/^https?:\/\//i.test(options.url)) return;
		if (!/(^|\/)api\//.test(options.url)) return;
		return {
			send: function (headers, done) { setTimeout(function () { done(404, 'Not Found'); }, 0); },
			abort: function () {}
		};
	});

	// 엑셀 내려받기 같은 /api 링크는 서버가 있어야 열린다
	$(document).on('click', 'a[href^="/api/"]', function (e) {
		e.preventDefault();
		TMA.toast('서버에 연결한 뒤 사용할 수 있습니다.');
	});
}

/* 주소에서 파일 이름만 꺼낸다 (/a/admin/admin_main.html?x=1 → admin_main.html) */
function pageName(url) {
	return String(url || '').split(/[?#]/)[0].split('/').pop();
}

/* ---- 1) 셸 초기화 -------------------------------------------------------- */

function initAdminShell() {
	var path = location.pathname;

	// 현재 메뉴 표시. 하위 화면(상품 등록 등)은 body 의 data-nav 로 상위 메뉴를 가리킨다.
	var navPage = pageName($('body').data('nav') || path);
	// 하단의 '관리자 · 권한' 링크도 활성 대상에 포함한다
	var $active = $('.admin-nav__link, .admin-side__foot a')
		.filter(function () { return pageName($(this).attr('href')) === navPage; });
	$active.addClass('is-active');

	// 상단 경로. 화면에서 data-crumb 을 주면 그 값을, 없으면 현재 메뉴 이름을 쓴다.
	var crumb = $('body').data('crumb') || $active.first().text() || '관리자';
	$('[data-crumb-slot]').text(crumb);

	// 오늘 날짜 — 서버 시간이 아니라 표시용이므로 브라우저 기준으로 찍는다
	$('[data-today]').each(function () {
		var d = new Date();
		var p = function (n) { return String(n).padStart(2, '0'); };
		$(this).text(d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' · KST');
	});

	initDrawer();
	loadAdminMe();
}

function initDrawer() {
	function open() {
		$('#admin-side').addClass('is-open');
		$('<div class="admin-scrim" data-side-close>').appendTo('body');
	}
	function close() {
		$('#admin-side').removeClass('is-open');
		$('.admin-scrim').remove();
	}
	$(document).on('click', '[data-side-open]', open);
	$(document).on('click', '[data-side-close]', close);
	$(document).on('keydown', function (e) { if (e.key === 'Escape') close(); });
}

/*
 * 로그인 확인 + 상단바 표시.
 * 로그인 여부 판단은 서버가 한다. 401/403 이면 로그인 화면으로 보낸다.
 * 백엔드 미구현 구간에서는 404 가 오는데, 그건 "로그인 안 됨"이 아니라
 * "API 가 아직 없음"이므로 퍼블리싱 확인을 위해 통과시킨다.
 */
function loadAdminMe() {
	/*
	 * 원래는 /api/admin/me 를 불렀는데 서버에 없는 주소라 항상 404 였고,
	 * 그래서 누가 로그인했든 "MJ · 최고 관리자" 라는 가짜 값이 떠 있었다.
	 *
	 * 서버에 "내 정보" 전용 주소가 없으므로,
	 * 로그인할 때 받은 accessToken 안에 들어 있는 회원 번호로 조회한다.
	 *
	 * custom.js 가 없는 화면에서는 조용히 넘어간다.
	 */
	if (typeof func_ajax !== 'function' || typeof listener_is_login !== 'function') { return; }
	if (!listener_is_login()) { return; }

	var id = adminMyUserId();
	if (id == null) { return; }

	var _data = new Map();
	_data.url = '/api/user';
	_data.type = 'GET';
	_data.param = { id: id };
	_data.success = function (me) {
		var name = me.name || me.nick || me.username || '관리자';
		$('[data-admin-me]').text(name + ' · 관리자').attr('title', me.username || '');
	};
	_data.error = function () {
		$('[data-admin-me]').text('관리자');
	};
	func_ajax(_data);
}

/* accessToken(JWT) 가운데 조각에 들어 있는 회원 번호를 꺼낸다 */
function adminMyUserId() {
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

/* ---- 2) 목록 화면 공통 --------------------------------------------------- */

function initTableSelect() {
	// 헤더의 전체선택
	$(document).on('change', '[data-check-all]', function () {
		var on = this.checked;
		$(this).closest('table').find('tbody [data-check]').prop('checked', on);
		syncPicked($(this).closest('table'));
	});

	$(document).on('change', '[data-check]', function () {
		var $table = $(this).closest('table');
		var total = $table.find('tbody [data-check]').length;
		var on = $table.find('tbody [data-check]:checked').length;
		$table.find('[data-check-all]').prop('checked', total > 0 && total === on);
		syncPicked($table);
	});

	function syncPicked($table) {
		var n = $table.find('tbody [data-check]:checked').length;
		$('[data-picked]').text(n);
		// 선택이 있어야 의미가 있는 버튼은 잠가둔다
		$('[data-needs-pick]').prop('disabled', n === 0);
	}

	$('[data-needs-pick]').prop('disabled', true);
}

/* 선택된 행의 값을 배열로 */
function pickedValues(selector) {
	return $(selector || '[data-check]:checked').map(function () { return this.value; }).get();
}

/* ---- 시작 --------------------------------------------------------------- */

$(function () {
	initAdminShell();
	initTableSelect();
});

/** 화면에 보이는 주문번호 (WBS 4.4.4) : "WY" + (1000 + 순번), 예 WY1043. 서버 Purchase.getDisplayNo 와 같은 규칙 */
function orderNo(id) { return id == null || id === '' ? '' : 'WY' + (1000 + Number(id)); }

