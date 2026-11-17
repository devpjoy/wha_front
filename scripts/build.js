/* =============================================================================
   배포용 빌드 (Vercel 이 배포할 때 실행 : vercel.json 의 buildCommand)

   화면 HTML 의 공통 조각 자리
	   <th:block th:replace="~{component/header}" />
   를 component/header.html 내용으로 바꿔 끼운 완성본을 dist/ 에 만든다.
   (로컬에서 efilow_server 로 볼 때는 서버의 Thymeleaf 가 같은 일을 한다.)

   - 프로젝트 폴더 전체를 dist/ 로 복사한다 (.git · scripts · component · dist 는 빼고)
   - .html 파일만 조각을 끼우고, Thymeleaf 표시(xmlns:th · th:inline)를 지운다
   - 끼울 조각 파일이 없으면 빌드를 멈춘다 (헤더 없는 화면이 배포되지 않게)

   로컬 확인 : node scripts/build.js  → dist/ 폴더를 열어 보면 된다
   ============================================================================= */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const SKIP = new Set(['.git', 'scripts', 'component', 'dist', 'node_modules', '.vercel', '.DS_Store']);
const TAG = /^([ \t]*)<th:block th:replace="~\{([a-z0-9_\/-]+)\}" \/>[ \t]*$/gm;

let pages = 0, pieces = 0;

function fill(html, file) {
	html = html.replace(TAG, (all, indent, name) => {
		const src = path.join(ROOT, name + '.html');
		if (!fs.existsSync(src)) throw new Error(file + ' : 조각 파일이 없습니다 → ' + name + '.html');
		pieces++;
		return fs.readFileSync(src, 'utf8').replace(/\n$/, '').split('\n').map(l => l ? indent + l : l).join('\n');
	});
	if (/th:replace|th:block/.test(html)) throw new Error(file + ' : 바꾸지 못한 th:replace 가 남아 있습니다 (한 줄에 <th:block th:replace="~{...}" /> 만 있어야 합니다)');
	return html
		.replace(' xmlns:th="http://www.thymeleaf.org"', '')
		.replace(/ th:inline="none"/g, '');
}

function copy(dir, rel) {
	fs.mkdirSync(path.join(OUT, rel), { recursive: true });
	for (const name of fs.readdirSync(dir)) {
		if (SKIP.has(name)) continue;
		const from = path.join(dir, name), to = path.join(OUT, rel, name);
		if (fs.statSync(from).isDirectory()) { copy(from, path.join(rel, name)); continue; }
		if (name.endsWith('.html')) { fs.writeFileSync(to, fill(fs.readFileSync(from, 'utf8'), path.join(rel, name))); pages++; }
		else fs.copyFileSync(from, to);
	}
}

fs.rmSync(OUT, { recursive: true, force: true });
copy(ROOT, '');
console.log('build ok : html ' + pages + '개, 끼운 조각 ' + pieces + '개 → dist/');
