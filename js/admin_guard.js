/* ============================================================================
   관리자 화면 공통 — 접근 가드

   반드시 assets/default/custom.js 다음에 불러와야 한다.

   하는 일 세 가지:
     1) 로그인이 필요할 때 스토어 첫 화면이 아니라 관리자 로그인 화면으로 보낸다
     2) 로그인하지 않았으면 서버에 요청을 보내기 전에 미리 막는다
     3) 로그인은 했지만 "관리자 권한이 없는" 계정이면 스토어로 돌려보낸다

   3번의 판단 근거는 서버의 권한 테이블이다.
       GET /api/permissiondetail/access
   로그인한 사람이 접근할 수 있는 화면 목록을 돌려주는데,
   권한 그룹(permissionuser)에 속하지 않은 일반 회원에게는 빈 목록이 온다.

   ※ 이건 화면을 가리는 것이고, 진짜 막는 건 서버다.
     서버도 같은 기준(권한 그룹 소속 = 관리자)으로 관리 기능을 막는다 (PermittedServiceimpl.permitted · isAdmin).
     관리자에게는 ROLE_ADMIN 도 붙어서 hasRole('ADMIN') API 도 쓸 수 있다.
   ============================================================================ */

// custom.js 의 기본값(/index.html) 을 관리자 로그인 화면으로 바꾼다
loginUrlForAjax = "admin_login.html";

// 고객 화면은 해외 판매용이라 영어만 쓴다. 관리자 화면만 한국어로 되돌린다.
langForAjax = "ko";

(function () {
	// 로그인 화면 자신은 검사하지 않는다 (무한 반복 방지)
	var here = location.pathname.split("/").pop();
	if (here === "admin_login.html") { return; }

	// ── 1) 로그인 여부 ──────────────────────────────────────────────────
	if (!listener_is_login()) {
		location.replace("admin_login.html?redirect=" + encodeURIComponent(location.pathname));
		return;
	}

	// ── 2) 관리자 권한 여부 ─────────────────────────────────────────────
	// 확인이 끝날 때까지 화면을 잠깐 가려, 권한 없는 사람에게 내용이 스치지 않게 한다
	document.documentElement.style.visibility = "hidden";

	var _data = new Map();
	_data.url  = "/api/permissiondetail/access";
	_data.type = "GET";
	_data.param = {};

	_data.success = function (obj_data) {
		if (obj_data && obj_data.length > 0) {
			document.documentElement.style.visibility = "";   // 관리자 → 통과
			return;
		}
		document.documentElement.style.visibility = "";
		alert("관리자 권한이 없는 계정입니다. 스토어로 이동합니다.");
		location.replace("/index.html");
	};

	_data.error = function () {
		// 권한을 확인하지 못하면 통과시키지 않는다
		document.documentElement.style.visibility = "";
		alert("권한을 확인하지 못했습니다. 다시 로그인해 주세요.");
		location.replace("admin_login.html");
	};

	func_ajax(_data);
})();
