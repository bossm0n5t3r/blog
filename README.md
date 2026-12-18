# blog

## Prerequisites

- Node.js
- pnpm
- Hugo

## Usage

### New post

```shell
hugo new posts/new-post.md
```

새 글의 front matter에는 `toc = true`가 자동으로 추가된다. 글 상단의 목차를 숨기려면 `toc = false`로 변경한다. `toc`를 생략해도 목차는 표시된다.

### Summaries

```shell
pnpm summary
```

특정 포스트만 요약:

```shell
pnpm summary -- --only=posts/new-post.md
pnpm summary -- --only=new-post
SUMMARY_ONLY=posts/new-post.md pnpm summary
```

강제 재생성:

```shell
FORCE_SUMMARY=1 pnpm summary
```

필수 환경 변수:

```shell
OPENAI_API_KEY=sk-...
```

### Not By AI

front matter에 `not-by-ai = true`를 추가하면 본문 상단에 [Not By AI](https://notbyai.fyi/) 배지가 표시된다.
기본값은 `false`이며, 설정을 생략하면 배지가 표시되지 않는다.

### Presentation

front matter에 `presentation = true`를 추가하면 해당 글을 `reveal.js` 발표 화면으로 볼 수 있다.

```toml
+++
title = "..."
presentation = true
+++
```

- 진입: 글의 `|> Presentation` 링크, `P` 키(`ㅔ`도 동작), 또는 `?presentation=true`
- 종료: `Esc` 또는 좌상단 Exit
- 발표자 화면: `S` / PDF: `?presentation=true&print-pdf`에서 인쇄
- 최상위 `---`가 슬라이드 경계가 된다. `---` 앞뒤에 빈 줄이 없으면 앞 문단이 제목(`<h2>`)이 되어 경계가 사라진다.
- 각주(`#fn:1`)와 본문 앵커(`#heading`) 링크는 슬라이드 URL(`#/2`)과 충돌하므로 발표용 글에서는 피한다.
- 발표자 노트: `<aside class="notes">...</aside>` (블로그 화면에서는 숨겨지지만 HTML 소스에는 포함된다)
- 슬라이드 높이(720px)를 넘는 내용은 글꼴을 최대 70%까지 자동으로 줄인다. 그래도 넘치면 잘리므로 `---`로 슬라이드를 나눈다.

reveal.js 파일은 `pnpm install` 시 `postinstall`이 `static/vendor/reveal/`로 복사한다(gitignore).

직접 지웠다면 `pnpm presentation:prepare`로 다시 만든다.

### Dev

```shell
pnpm summary
hugo server -D
```

### Build

```shell
pnpm summary
hugo
```
