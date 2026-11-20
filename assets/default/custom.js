/* ajax 관련 */
// var baseUrlForAjax = "https://www.???.kr";
// var baseUrlForAjax = "http://localhost:8080";
// 화면을 내 컴퓨터(localhost)에서 열면 내 컴퓨터 서버(8080)로, 그 밖(Vercel 배포)은 운영 서버로 보낸다.
// (배포 전 서버 기능을 로컬에서 시험할 때, 아직 배포되지 않은 운영 서버로 요청이 가서 실패하지 않게)
var baseUrlForAjax = (location.hostname === "localhost" || location.hostname === "127.0.0.1")
	? "http://localhost:8080"
	: "https://amocosplus-api.zoyypakworks.xyz";	// 운영 서버 (AWS). 바꾸면 vercel.json 의 사진 주소도 같이
// 로그인이 필요할 때 보낼 주소. 관리자 화면은 js/admin_guard.js 에서 admin_login.html 로 바꾼다.
var loginUrlForAjax = "/index.html";

/**
 * 이 파일이 띄우는 안내 문구의 언어.
 *
 * 고객이 보는 화면은 해외 판매용이라 영어만 쓴다(기본값 "en").
 * 관리자 화면은 js/admin_guard.js 에서 "ko" 로 바꾼다.
 */
var langForAjax = "en";

var MSG_FOR_AJAX = {
    en: {
        login       : "Please sign in to continue.",
        noAuth      : "You do not have permission for this request.",
        duplicated  : "That information is already in use. Please try again.",
        gradeIssue  : "There is a problem with your account status.",
        tryAgain    : "Something went wrong. Please try again.",
        fileTooBig  : function (mb) { return "Each file must be " + mb + "MB or smaller."; },
        maxLength   : function (n)  { return "Up to " + n + " characters."; },
        copied      : function (t)  { return "Copied: " + t; }
    },
    ko: {
        login       : "로그인이 필요합니다.",
        noAuth      : "권한이 없는 요청입니다.",
        duplicated  : "중복된 정보입니다. 다시 시도해주세요.",
        gradeIssue  : "회원 등급에 문제가 있습니다.",
        tryAgain    : "처리하지 못했습니다. 다시 시도해주세요.",
        fileTooBig  : function (mb) { return "파일 1개당 " + mb + "MB 까지 올릴 수 있습니다."; },
        maxLength   : function (n)  { return "최대 " + n + "자까지 입력 가능합니다."; },
        copied      : function (t)  { return t + " 복사 완료!"; }
    }
};

/** 현재 언어의 문구를 꺼낸다. */
function msgForAjax(key) {
    var pack = MSG_FOR_AJAX[langForAjax] || MSG_FOR_AJAX.en;
    return pack[key];
}

/**
 * 로그인이 필요할 때 부르는 함수.
 *
 * 토큰을 지우고 로그인 화면으로 보내되, **이미 그 화면에 있으면 보내지 않는다.**
 * (index.html 에서 /index.html 로 보내면 새로고침이 무한 반복된다)
 *
 * 이미 그 화면이라면 토큰만 지우고 한 번만 새로고침한다.
 * 토큰이 지워졌으니 다음 요청은 비로그인 상태로 나가고, 공개 화면은 정상 동작한다.
 */
/**
 * 로그인 후 "가려던 곳"으로 돌려보낼 때 쓸 안전한 주소를 고른다.
 *
 * ?redirect= 값을 그대로 쓰면 바깥 사이트로 튕겨 보낼 수 있다(open redirect).
 * 로그인 직후에 벌어지면 가짜 사이트로 유도하기 딱 좋은 통로가 된다.
 *
 * "/" 로 시작하는지만 보는 검사로는 막을 수 없다.
 * 브라우저는 주소에서 역슬래시를 슬래시처럼 다루기 때문에
 *     /\evil.com  →  http://evil.com/
 * 처럼 바깥으로 나가버린다.
 *
 * 그래서 문자열을 직접 보지 않고, 브라우저에게 실제로 어디로 가는지 물어본 뒤
 * 그 결과가 우리 사이트(origin)인 경우에만 통과시킨다.
 *
 * @param  {string} back     ?redirect= 로 받은 값
 * @param  {string} fallback 쓸 수 없을 때 대신 갈 곳
 * @return {string} 실제로 이동해도 되는 주소
 */
/**
 * 지금 로그인한 사람이 맞는지 비밀번호로 다시 확인한다.
 *
 * 왜 필요한가 —
 *   이 서버는 비밀번호를 바꿀 때 "현재 비밀번호"를 확인하지 않는다.
 *   그래서 로그인한 채 자리를 비운 브라우저를 남이 만지면 비밀번호를 바꿔
 *   계정을 통째로 가져갈 수 있다. 화면 쪽에서라도 한 번 막는다.
 *
 * 주의 —
 *   확인용이라도 결국 로그인을 한 번 더 하는 것이라, 서버가
 *   createRefreshToken 안에서 이전 토큰을 지우고 새로 발급한다.
 *   지금은 토큰에 만료시각이 없어 새로 받아도 글자가 똑같지만,
 *   나중에 만료가 들어가면 달라진다. 그때 로그인이 풀리지 않도록
 *   받은 토큰으로 갈아끼워 둔다.
 *
 * @param {string}   username 로그인 아이디
 * @param {string}   password 사용자가 입력한 현재 비밀번호
 * @param {Function} onOk     확인됨
 * @param {Function} onFail   틀렸거나 확인하지 못함 (이유 문자열을 넘겨준다)
 */
/**
 * 비밀번호 칸 옆에 "보기" 단추를 붙인다.
 *
 * 화면마다 입력칸 생김새(class)가 달라서, 칸을 하나하나 고치는 대신
 * 페이지가 열릴 때 type="password" 를 전부 찾아 감싸는 방식으로 처리한다.
 * 그래서 새 비밀번호 칸이 생겨도 따로 손댈 필요가 없다.
 *
 * 눈 모양 두 개를 미리 넣어두고 보이는 쪽만 바꾼다.
 */
function listener_password_toggle(root) {
    let inputs = $(root || document).find('input[type="password"]').not("[data-pw-done]");

    inputs.each(function () {
        let $input = $(this).attr("data-pw-done", "1");

        // 이미 감싸져 있으면 건너뛴다 (목록을 다시 그리는 화면 대비)
        if ($input.parent().hasClass("pw-wrap")) { return; }

        let $btn = $('<button type="button" class="pw-eye" aria-label="비밀번호 보기" aria-pressed="false">')
            .html(
                '<svg class="pw-eye__show" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">'
              + '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/></svg>'
              + '<svg class="pw-eye__hide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" hidden>'
              + '<path d="M2 12s3.6-6.5 10-6.5c2 0 3.7.6 5.1 1.4M22 12s-3.6 6.5-10 6.5c-2 0-3.7-.6-5.1-1.4"/>'
              + '<line x1="3" y1="3" x2="21" y2="21"/></svg>'
            );

        $input.wrap('<span class="pw-wrap"></span>').after($btn);
    });
}

/** 보기 단추를 눌렀을 때 — 글자를 보였다 감췄다 한다 */
$(function () {
    listener_password_toggle(document);

    $(document).on("click", ".pw-eye", function () {
        let $btn   = $(this);
        let $input = $btn.siblings('input');
        let show   = $input.attr("type") === "password";

        $input.attr("type", show ? "text" : "password");
        $btn.attr("aria-pressed", show ? "true" : "false")
            .attr("aria-label", show ? "비밀번호 감추기" : "비밀번호 보기");
        $btn.find(".pw-eye__show").prop("hidden", show);
        $btn.find(".pw-eye__hide").prop("hidden", !show);

        // 눌러도 커서가 입력칸에 남아 있게 한다
        $input.trigger("focus");
    });
});

function listener_reauth(username, password, onOk, onFail) {
    if (!username || !password) {
        onFail("empty");
        return;
    }

    $.ajax({
        url         : baseUrlForAjax + "/api/user/login",
        method      : "POST",
        contentType : "application/json; charset=utf-8",
        data        : JSON.stringify({ username: username, password: password })
    })
    .done(function (data, status, xhr) {
        // 이 서버는 로그인에 실패해도 200 을 준다.
        // 성공 여부는 RefreshToken 헤더가 왔는지로 판단한다.
        var refreshToken = xhr.getResponseHeader("RefreshToken");
        if (refreshToken === null || $.trim(refreshToken + "") === "") {
            onFail("wrong");
            return;
        }
        // 서버가 이전 토큰을 무효화했으므로 새 것으로 갈아끼운다
        localStorage.setItem("refreshToken", refreshToken);
        onOk();
    })
    .fail(function () {
        onFail("network");
    });
}

function listener_safe_redirect(back, fallback) {
    try {
        if (!back) { return fallback; }
        var url = new URL(back, location.origin);
        if (url.origin !== location.origin) { return fallback; }
        // http/https 가 아닌 것(javascript:, data: 등)은 받지 않는다
        if (url.protocol !== location.protocol) { return fallback; }
        return url.pathname + url.search + url.hash;
    } catch (e) {
        return fallback;
    }
}

// 로그인 화면으로 보내는 중인지. 화면에서 요청 여러 개가 한꺼번에 401 을 받으면
// 이 함수가 연달아 불려서 경고창이 줄줄이 뜨고 이동도 엉킨다. 한 번만 하게 막는다.
var goingToLoginForAjax = false;

function listener_go_login(message) {
    if (goingToLoginForAjax) { return true; }
    goingToLoginForAjax = true;

    if (message) { alert(message); }

    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");

    let here   = (location.pathname.split("/").pop() || "index.html");
    let target = (String(loginUrlForAjax).split("?")[0].split("/").pop() || "index.html");

    if (here !== target) {
        // 로그인 화면으로 보낸다.
        // (예전에 여기서 listener_go_login() 을 다시 불러 무한 재귀로 뻗었다)
        location.replace(loginUrlForAjax);
        return true;
    }

    // 같은 화면이다. 새로고침은 딱 한 번만 (무한 반복 방지)
    try {
        if (sessionStorage.getItem("reloadedAfterLogout") !== "1") {
            sessionStorage.setItem("reloadedAfterLogout", "1");
            location.reload();
            return true;
        }
    } catch (e) { /* sessionStorage 가 막혀 있으면 새로고침하지 않는다 */ }

    return false;
}
function listenerGetAccessToken(_data){
    $.ajax({
        url: baseUrlForAjax + "/api/auth",
        method: "POST",
        beforeSend : function(xhr){
            let refreshToken = localStorage.getItem("refreshToken");
            xhr.setRequestHeader("RefreshToken", refreshToken);
        },
        contentType : 'application/json; charset=utf-8',
        success: (data, status, xhr)=>{
            _data.success(data, status, xhr);
        },
        error: (data, status, xhr)=>{
            _data.error(data, status, xhr);
        },
    });
}
function func_ajax(_data) {
    let paramData = null;
    let contentType = 'application/json; charset=utf-8';
    if(isNull(_data.param)){
    } else {
        if(_data.type === "GET"){
            paramData = $.param(_data.param);
        } else {
            if(isNull(_data.contentType)){
                paramData = JSON.stringify(_data.param);
            } else {
                //alert("formData");
                paramData = _data.param;
                contentType = false;
            }
        }
    }

    $.ajax({
        url: baseUrlForAjax + _data.url,
        type: _data.type,
        headers: {
            "Authorization":localStorage.getItem("accessToken")
        },
        contentType : contentType,
        data: paramData,
        cache: false,
        processData : false,
        success: (data, status, xhr)=>{
            // alert(JSON.stringify(data));
            // success
            if (xhr.status >= 200 && xhr.status < 300) {
                _data.success(data, status, xhr);
            } else {
                alert(msgForAjax("tryAgain"));
            }
        },
        error: (data, status, xhr)=>{
            /*
            alert(data.status);
            alert(JSON.stringify(data));
             */
            // error
            if(data.status === 401){
                //access token 만료
                if(_data.retry == null || _data.retry === false){
                    //access token 만료되었을때 다시 시도
                    //alert("access token expired!");
                    _data.retry = true;
                    access_token(_data);
                } else {
                    // 안내는 listener_go_login 안에서 한 번만 띄운다 (동시 요청 시 창이 겹치지 않게)
                    listener_go_login(msgForAjax("login"));
                }
            } else if(data.status === 403){
                // 권한이 없음.
                //alert(_data["url"] + " : no access auth.");
                listener_go_login(msgForAjax("noAuth"));
                return false;
            } else if(data.status === 406){
                //refresh token 만료
                listener_go_login(msgForAjax("login"));
            } else if(data.status === 409){
                alert(msgForAjax("duplicated"));
            } else if(data.status === 423){
                alert(msgForAjax("gradeIssue"));
            } else {
                _data.error(data, status, xhr);
            }
        },
    });
}
function access_token(_data){

    let refreshToken = localStorage.getItem("refreshToken");
    if(refreshToken === null || refreshToken + "" === "undefined" || refreshToken + "" === ""){
        //alert("리프레쉬 토큰이 없습니다.");
        listener_go_login();
        return false;
    }

    $.ajax({
        url: baseUrlForAjax + "/api/auth",
        method: "POST",
        beforeSend: function (xhr) {
            xhr.setRequestHeader("Content-type", "application/json");
            xhr.setRequestHeader("RefreshToken", localStorage.getItem("refreshToken"));
        },
        cache: false,
        success: (data, status, xhr)=>{
            switch(xhr.status){
                case 200:
                    let accessToken = xhr.getResponseHeader("Authorization");
                    localStorage.setItem("accessToken", accessToken);
                    func_ajax(_data);
                    break;
                default:
                    alert(msgForAjax("tryAgain"));
                    console.log("no matching status code");
                    break;
            }
        },
        error: (data, status, xhr)=>{
            //alert(JSON.stringify(data));
            switch(data.status){
                case 401:
                    listener_go_login(msgForAjax("login"));
                    break;
            }
        },
    });
}
function readURLFile(input, listener_after_upload) {
    let limit_each_file_size = 10;
    let temp_id = $(input).attr("id") + "";
    if (input.files && input.files[0]) {
        let reader = new FileReader();
        reader.readAsDataURL(input.files[0]);
        reader.onload = function(e) {
            let temp_each_file_size = input.files[0].size / (1024 * 1024);
            if (temp_each_file_size > limit_each_file_size) {
                alert(msgForAjax("fileTooBig")(limit_each_file_size));
                $(input).val("");
                return false;
            }
            let file_type = "image";
            if (!input.files[0].type.match('image.*')) {
                file_type = "file";
            } else {
                file_type = "image";
            }
            listener_upload_file(input.files[0], file_type, listener_after_upload);
        }
    }
}
function listener_upload_file(obj_file, file_type, listener_after_upload) {
    let fileData = new FormData();
    fileData.append("file", obj_file);

    $.ajax({
        url: baseUrlForAjax + "/api/default/uploadFile",
        type: "POST",
        data: fileData ,
        cache : false,
        contentType : false,
        processData : false,
        success: (data, status, xhr)=>{
            //alert(xhr.status);
            switch(xhr.status){
                case 201:
                    //alert(data);
                    listener_after_upload(file_type, data.url);
                    break;
                default:
                    console.log("no matching status code");
            }
        },
        error: (data)=>{
            alert(msgForAjax("tryAgain"))
        },
    });
}

/* list관련 기능 */
function set_search_sdatefdate(obj, obj_target, obj_func){
    var temp_d = new Date();
    $("#search_"+obj_target+"_fdate").val(dateToStringFormat(temp_d));

    switch(obj){
        case 'null':
            $("#search_"+obj_target+"_fdate").val("");
            $("#search_"+obj_target+"_sdate").val("");
            break;
        case 'today':
            $("#search_"+obj_target+"_sdate").val(dateToStringFormat(temp_d));
            break;
        case 'week':
            temp_d.setDate(temp_d.getDate() - 7);
            $("#search_"+obj_target+"_sdate").val(dateToStringFormat(temp_d));
            break;
        case 'month':
            temp_d.setMonth(temp_d.getMonth() - 1);
            $("#search_"+obj_target+"_sdate").val(dateToStringFormat(temp_d));
            break;
    }
    obj_func();
}
function set_search_keyword(obj_target){
    let search_keyword = $("#search_"+obj_target+"_keyword").val();
    let search_keyword_each = $(".search_"+obj_target+"_keyword_each");
    for (let i = 0; i < search_keyword_each.length; i++) {
        let t_name = $(search_keyword_each[i]).attr("name") + "";
        $(search_keyword_each[i]).val("");
    }
    listener_keyword_changed();

    $(".search_"+obj_target+"_keyword_each").removeClass("hide");
    $(".search_"+obj_target+"_keyword_each").addClass("hide");
    $(".search_"+obj_target+"_keyword_each_" + search_keyword).removeClass("hide");
}
function check_chk(obj_class){
    let all_checked = true;
    let input_each = $("." + obj_class + "_each");
    for(let i=0;i<input_each.length;i++){
        let each_checked = $(input_each[i]).prop("checked");
        if(each_checked){
        } else {
            all_checked = false;
        }
    }
    $("." + obj_class + "_all").prop("checked", all_checked);
}
function check_chk_delete(){
    check_chk("input_chk_delete");
}
function listener_chk(obj, obj_class){
    let keyword = $(obj).attr("keyword");
    let checked = $(obj).prop("checked");
    //alert(checked);
    switch(keyword){
        case "all" :
            if(checked){
                $("."+obj_class+"_each").prop("checked", true);
            } else {
                $("."+obj_class+"_each").prop("checked", false);
            }
            break;
        default :
            check_chk(obj_class);
            break;
    }
}
function listener_chk_delete(obj, obj_target){
    listener_chk(obj, "input_chk_delete_" + obj_target);
}

function listenerGetDeleteIds(obj_target){
    let ids = [];
    let input_chk_delete_each = $(".input_chk_delete_"+obj_target+"_each");
    for(let i=0;i<input_chk_delete_each.length;i++){
        let each_checked = $(input_chk_delete_each[i]).prop("checked");
        if(each_checked){
            ids.push($(input_chk_delete_each[i]).attr("keyword"));
        }
    }
    return ids;
}

function listenerSetSearchKeyword(obj_target){
    let select_search_keyword = $(".select_search_" + obj_target + "_keyword");
    for (let t = 0; t < select_search_keyword.length; t++) {
        let select_temp_name = $(select_search_keyword[t]).attr("name");
        let option_temps = $(select_search_keyword[t]).find("option");
        for(let i=0;i<option_temps.length;i++){
            let a_html = $(option_temps[i]).html();
            let a_value = $(option_temps[i]).attr("value");
            $(".font_" + obj_target + "_" + select_temp_name +"_" + a_value).html(a_html);
        }
    }
}
function listenerGetBooleanFromSelect(obj_id){
    let search_deleted = null;
    let obj = "#" + obj_id;
    if ($(obj).val() !== "") {
        search_deleted = ($(obj).val() === "true");
    }
    return search_deleted;
}
/* scrollList관련 기능 */
function listenerGetCursor(obj_target){
    let cursor = null;
    let input_cursor_id = $(".input_cursor_"+obj_target+"_id");
    if(input_cursor_id.length > 0){
        cursor = $(input_cursor_id[input_cursor_id.length - 1]).val();
    }
    return cursor;
}
function listenerAfterScrollList(obj_target){
    let font_order = $(".font_"+obj_target+"_order");
    for (let t = 0; t < font_order.length; t++) {
        $(font_order[t]).text((t+1));
    }
    listenerSetSearchKeyword(obj_target);
}
/* pagedList관련 기능 */
// 순번배정 기능
function listenerFontOrder(obj_target, obj_num){
    if(isNull(obj_num)){
        obj_num = 0;
    }
    let font_order = $(".font_"+obj_target+"_order");
    for(let each of font_order){
        $(each).text(++obj_num);
    }
}
function listenerAfterPagedList(obj_data, obj_target){
    let tempOrder = (Number(obj_data["callpage"]) - 1) * Number(obj_data["callpage"]);
    listenerFontOrder(obj_target, tempOrder);

    $(".font_"+obj_target+"_total_itemcount").text(obj_data["listsize"]);
    $("#search_"+obj_target+"_callpage").val(obj_data["callpage"]);
    listenerSetSearchKeyword(obj_target);

    let callpage = obj_data["callpage"];
    let totalpage = obj_data["totalpage"];
    //가장 앞 페이지로 긴급 이동
    $("#ul_"+obj_target+"_pagination").append(
        `<li class="paginate_button page-item previous"><a href="javascript:listener_${obj_target}_callpage(1)" class="page-link">&lt;&lt;</a></li>`
    );
    //현재 페이지 보다 앞페이지로 이동 하는 부분
    for (let i = 0; i < 3;i++){
        let tempPage = callpage - 3 + i;
        if(tempPage > 0){
            $("#ul_"+obj_target+"_pagination").append(
                `<li class="paginate_button page-item"><a href="javascript:listener_${obj_target}_callpage('${tempPage}')" class="page-link">${tempPage}</a></li>`
            );
        }
    }
    $("#ul_"+obj_target+"_pagination").append(
        `<li class="paginate_button page-item active"><a href="javascript:listener_${obj_target}_callpage('${callpage}')" class="page-link">${callpage}</a></li>`
    );
    //현재 페이지 보다 뒤페이지로 이동 하는 부분
    for(let i=0;i<3;i++){
        let tempPage = callpage + 1 + i;
        if(tempPage <= totalpage){
            $("#ul_"+obj_target+"_pagination").append(
                `<li class="paginate_button page-item"><a href="javascript:listener_${obj_target}_callpage('${tempPage}')" class="page-link">${tempPage}</a></li>`
            );
        }
    }
    $("#ul_"+obj_target+"_pagination").append(
        `<li class="paginate_button page-item next"><a href="javascript:listener_${obj_target}_callpage('${totalpage}')" class="page-link">&gt;&gt;</a></li>`
    );
}

/* create관련 기능 */

var input_delay_timer;
function inputOnChange(obj_func) {
    clearTimeout(input_delay_timer);
    input_delay_timer = setTimeout(() => {
        obj_func();
    }, 200);
}


function listenerBeforeCreate(){
    let input_required = $(".input_required");
    for(let i=0;i<input_required.length;i++){
        if ($.trim($(input_required[i]).val()) == "") {
            alert($(input_required[i]).attr("placeholder"));
            $(input_required[i]).focus();
            return false;
        }
    }
    return true;
}
function listenerSetImage(obj_this, obj_func){
    let tempId = $(obj_this).attr("id");
    let inputFile = document.getElementById(tempId);
    if (inputFile.files.length > 0) {
        let tempFile = inputFile.files[0];
        let src = URL.createObjectURL(tempFile);
        let img_id = "#img_" + tempId;
        $(img_id).removeClass("hide");
        $(img_id).attr("src", src);
        if(obj_func != null){
            obj_func();
        }
    }
}
function listenerCreateParam(){
    let _param = {
    };
    let input_param = $(".input_param");
    for(let each of input_param){
        let temp_type = $(each).attr("type") + "";
        if(temp_type === "checkbox"){
            _param[$(each).attr("name")] = $(each).prop("checked");
        } else {
            _param[$(each).attr("name")] = $(each).val();
        }
    }
    return _param;
}
function listenerGetArrayData(obj_target){
    let array_temp = [];
    $("." + obj_target).each(function(){
        array_temp.push($(this).val());
    });
    return array_temp;
}
/* detail관련 기능 */
function listenerAfterDetail(obj_data, obj){
    let detailKeys = Object.keys(obj_data)
    for (let eachKey of detailKeys){
        // 서버 값은 글자로만 넣는다 (HTML 로 넣으면 고객이 쓴 내용의 스크립트가 관리자 화면에서 실행될 수 있음, WBS 6.1 보안 점검)
        $(".font_"+obj+"_" + eachKey).text(obj_data[eachKey] == null ? "" : obj_data[eachKey]);

        let eachType = $("#detail_"+obj+"_" + eachKey).attr("type");
        if(eachType === "checkbox"){
            $("#detail_"+obj+"_" + eachKey).prop("checked", obj_data[eachKey]);
        } else if(eachType === "radio"){
            $('input[name="'+obj +'_'+eachKey+'"][value="'+obj_data[eachKey]+'"]').prop("checked",true);
            $("#detail_"+obj+"_" + eachKey).val(obj_data[eachKey]);
        } else {
            let tempValue = "";
            if(!isNull(obj_data[eachKey])){
                tempValue = obj_data[eachKey] + "";
            }
            console.log(tempValue);
            $("#detail_"+obj+"_" + eachKey).val(tempValue);
            if($("#detail_"+obj+"_" + eachKey).prop('tagName') === "SELECT"){
                $(".font_"+obj+"_" + eachKey).text($("#detail_"+obj+"_" + eachKey + " option:selected").text());
            }
        }


        if(!isNull(obj_data[eachKey])){
            $("#img_"+obj+"_" + eachKey).removeClass("hide");
            $("#img_"+obj+"_" + eachKey).attr("src", obj_data[eachKey]);
        }
    }
}
/* js 추가 기능 */
function isNull(x) {
    let result_x = false;
    x = x + "";
    if(x == null || x === "null" || x === "" || x === "undefined"){
        result_x = true;
    } else {
    }
    return result_x;
}
function number2digit(x) {
    var return_val = x + "";
    if(Number(x) < 10){
        return_val = "0" + return_val;
    }
    return return_val;
}
function numberWithCommas(x) {
    x = x + "";
    let result_x = "";
    let result_x_head = "";
    let result_x_tail = "";
    if(x.indexOf(".") > -1){
        let split_result_x = x.split('.');
        result_x_head = split_result_x[0];
        result_x_tail = "." + split_result_x[1];
    } else {
        result_x_head = x;
    }
    result_x = result_x_head.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + result_x_tail
    return result_x;
}
/* ---- 금액 ----
   서버는 금액을 모두 센트 정수로 주고받습니다 (1299 = $12.99).
   화면에 보여줄 때는 usd(), 관리자 입력칸은 달러(12.99)로 받고 dollarsToCents() 로 바꿔서 보냅니다. */
function usd(cents) {
    let n = Math.round(Number(cents) || 0);
    let abs = Math.abs(n);
    let c = abs % 100;
    return (n < 0 ? "-" : "") + "$" + numberWithCommas(Math.floor(abs / 100)) + "." + (c < 10 ? "0" : "") + c;
}
// 입력칸에 넣을 달러 값 (1299 → "12.99"). 값이 없으면 빈칸.
function centsToDollars(cents) {
    if (cents == null || cents === "") { return ""; }
    return (Number(cents) / 100).toFixed(2);
}
// 입력한 달러 → 센트 ("12.99" → 1299). 빈칸이면 null, 숫자가 아니거나 소수 셋째 자리 이하가 있으면 NaN.
function dollarsToCents(text) {
    let s = String(text == null ? "" : text).trim().replace(/[$,]/g, "");
    if (s === "") { return null; }
    if (!/^\d+(\.\d{1,2})?$/.test(s)) { return NaN; }
    return Math.round(Number(s) * 100);
}
function numberWithKM(num) {
    num = Number(num);
    let tempNum = 0;
    let tempText = "";
    if (num >= 1_000_000) {
        tempNum = (num / 1_000_000).toFixed(1).replace(/\.0$/, '');
        tempText = 'M';
    } else if (num >= 1_000) {
        tempNum = (num / 1_000).toFixed(1).replace(/\.0$/, '');
        tempText = 'k';
    } else {
        tempNum = num.toString();
    }
    return numberWithCommas(tempNum) + tempText;
}
function numberWithK(x) {
    let result_x = 0;
    x = Number(x);
    if(x < 1000){
        return x + "";
    } else if(x < 1000000){
        //천부터 백만 사이
        result_x = x * 0.001;
        result_x.toFixed(1);
        return result_x + "K";
    } else {
        result_x = x * 0.001 * 0.001;
        result_x.toFixed(1);
        return result_x + "M";
    }
}

function diffDate(obj_d1, obj_d2){
    let date1 = null;
    if(obj_d1 == null){
        date1 = new Date();
    } else {
        date1 = new Date(obj_d1);
    }
    let date2 = new Date(obj_d2);

    let diffInMilliseconds = date2.getTime() - date1.getTime();
    if(diffInMilliseconds < 0){
        return "time over";
    }
    let diffInSeconds = diffInMilliseconds / 1000;
    let diffInMinutes = diffInSeconds / 60;
    let diffInHours = diffInMinutes / 60;
    let diffInDays = diffInHours / 24;

    let diffNum = 0;
    let diffText = "";

    if(diffInDays > 0){
        diffNum = diffInDays;
        diffText = "day";
    } else if(diffInHours > 0){
        diffNum = diffInHours;
        diffText = "hour";
    } else {
        diffNum = diffInMinutes;
        diffText = "minute";
    }

    if(diffNum > 1){
        diffText += "s";
    }
    return diffNum.toFixed(0) + " " + diffText;
}

function getNextDay(date_string, days) {
    let date = null;
    if(date_string == null){
        date = new Date();
    } else {
        date = new Date(date_string);
    }
    if(days == null){
        days = 1;
    }
    date.setDate(date.getDate() + days);
    return dateToStringFormat(date);
}
function dateToStringFormat(date) {
    if(date == null){
        date = new Date();
    }
    let d = date.getDate();
    let m = date.getMonth();
    let y = date.getFullYear();
    let temp_today = y + "-" + number2digit(m+1) + "-" + number2digit(d) + "";
    return temp_today;
}
function getIdFromUrl(obj){
    let temp_url_with_idx = obj;
    if(obj == null){
        temp_url_with_idx = window.location.href;
    }
    let split_slash_temp_idx = temp_url_with_idx.split('/');
    let temp_idx = split_slash_temp_idx[split_slash_temp_idx.length - 1];
    let split_question_temp_idx = temp_idx.split('?');
    if(split_question_temp_idx.length > 0){
        temp_idx = split_question_temp_idx[0];
    }
    return temp_idx;
}
function listener_maxlength_check(obj, obj1){
    let this_temp_val = $(obj).val();
    let this_temp_max = Number(obj1);
    if(this_temp_val.length > this_temp_max){
        alert(msgForAjax("maxLength")(this_temp_max));
        $(obj).val(this_temp_val.substring(0, this_temp_max));
    }
}
function location_href_path_param(obj_param, obj_add_path){
    location.href = obj_param + "" + obj_add_path;
}
function getSprExceptionMsg(obj_param){
    let obj = JSON.parse(obj_param['responseText']);
    let stringTrace = JSON.stringify(obj['trace']);
    let index0 = stringTrace.indexOf("com.thc.sprapi.exception.SprException");
    let index1 = stringTrace.indexOf("\\r");
    let tempStringTrace = stringTrace.substring(index0, index1);
    tempStringTrace = tempStringTrace.replace("com.thc.sprapi.exception.SprException: ", "");
    return tempStringTrace;
}
function listener_detect_bottom() {
    let scrollTop = $(window).scrollTop();
    let innerHeight = $(window).innerHeight();
    let scrollHeight = $('body').prop('scrollHeight');
    return scrollTop + innerHeight >= scrollHeight;
}
function listener_detect_top(obj_top) {
    let scrollTop = $(window).scrollTop();
    return scrollTop <= obj_top;
}
function listener_copy_clipboard(obj_text) {
    window.navigator.clipboard.writeText(obj_text).then(() => {
        alert(msgForAjax("copied")(obj_text));
    });
}

/**/
function listener_logout() {
    // localStorage.clear() 는 저장된 걸 전부 지워서 장바구니까지 사라졌다.
    // 로그아웃으로 없애야 하는 건 "로그인 흔적"뿐이므로 그것만 골라 지운다.
    // (장바구니에는 상품 번호와 수량만 있어 남겨두어도 문제되지 않는다)
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("accessToken");
    localStorage.removeItem("tmm_pending_order");   // 결제하다 만 주문 정보
    try { sessionStorage.removeItem("reloadedAfterLogout"); } catch (e) { }
}

function listener_is_login() {
    let refreshToken = localStorage.getItem("refreshToken");
    return !isNull(refreshToken);
}
function listener_href(obj_href, obj_login) {
    let is_able = true;
    if(!isNull(obj_login)){
        //로그인 여부 확인
        if(listener_is_login()){
        } else {
            is_able = false;
        }
    } else {
        //확인 필요 없음.
    }

    //alert(is_able);
    if(is_able){
        if(!isNull(obj_href)){
            location.href = obj_href;
        } else {
            return true;
        }
    } else {
        listener_main_modal_open('login');
        return false;
    }
}

//비밀번호 확인칸 아래 안내 문구 (회원가입 · 비밀번호 재설정 공통)
//확인칸에 입력하는 동안 · 칸을 벗어날 때 두 값이 다르면 문구를 보이고, 같아지면 숨긴다. (버튼을 눌렀을 때의 검사는 각 화면에 그대로)
//확인칸이 비어 있을 때는 아직 입력 전이라 보이지 않는다.
function bind_password_match(pwSel, pw2Sel, msgSel){
	function check(){
		var pw1 = $(pwSel).val(), pw2 = $(pw2Sel).val();
		var mismatch = pw2 !== "" && pw1 !== pw2;
		$(msgSel).prop("hidden", !mismatch);
		$(pw2Sel).attr("aria-invalid", mismatch ? "true" : null);
	}
	$(document).on("input blur", pwSel + "," + pw2Sel, check);
}
