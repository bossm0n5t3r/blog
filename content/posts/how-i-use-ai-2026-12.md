+++
date = 2026-12-18T15:00:00+09:00
title = "나는 AI를 어떻게 쓰고 있는가 (2026년 12월)"
authors = ["Ji-Hoon Kim"]
tags = ["AI", "Productivity", "Workflow"]
categories = ["AI"]
series = ["나는 AI를 어떻게 쓰고 있는가"]
+++

[![](/images/Written-By-a-Human-Not-By-AI-Badge-white.svg)](https://notbyai.fyi/)

## 들어가며

처음 "나는 AI를 어떻게 쓰고 있는가"라는 글을 작성하고 벌써 4개월이 지났다. 그사이 AI는 많은 발전을 이루었고, AI를 바라보는 나의 생각도 많이 달라졌다.

그래서 일정한 주기를 정해두지는 않더라도, 앞으로 AI에 대한 생각과 활용 방식의 변화를 기록해 보고자 한다.

기존 글은 [나는 AI를 어떻게 쓰고 있는가 (2026년 08월)](https://blog.m0n5t3r.com/posts/how-i-use-ai-2026-08/)로 옮겼다.

이번 글에서는 다음과 같은 주제에 대해 이야기하고, 실제로 AI를 활용해 개발했던 사례도 소개하고자 한다.

- AI에 대한 내 생각과 최근 AI 생태계의 변화
- 현재 사용하는 모델과 서비스, 실제 개발에서의 AI 활용 방식
- AI Native 시대를 바라보는 개발자로서의 관점

## 2026년 08월 이후 무엇이 달라졌을까

먼저 개발 도구의 경우 기존 [oh-my-pi](https://omp.sh/)에서 각 모델 제공사의 공식 CLI를 사용하는 방식으로 전환했다.

그리고 AI의 활용 범위도 기존 개발 중심에서 일상생활까지 확대되었다.

모델에 대한 신뢰가 높아지면서 결과물을 검증하는 빈도도 자연스럽게 줄어들었다. 또한 기존 도구에 나를 맞추기보다는, 나에게 필요한 도구를 직접 만들어 사용하는 일이 많아졌다.

AI Native라는 개념에 대한 거부감도 이전보다 많이 줄어들었다. 이제는 자연스러운 시대적 흐름으로 받아들이고 있지만, 직접 학습하고 고민해야 한다는 원칙은 여전히 유지하고 있다.

이러한 변화의 배경에는 지난 4개월간 체감한 AI 모델의 성능 향상이 있었다.

### 2026년 12월의 AI 모델 생태계

지난 글을 작성할 당시 사용했던 GPT-5.6 Sol도 이제는 이전 세대의 모델이 되었다.

2026년 12월 18일 기준 주요 AI 모델들을 정리하면 다음과 같다.

날짜는 각 모델 제공사의 공식 발표 및 공개일을 기준으로 하며, 나열 순서에 특별한 의미는 없다.

| 개발사       | 모델                      | 발표 및 공개일                                 | 공식 발표                                                                                                                           |
|--------------|---------------------------|------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| OpenAI       | GPT-6.3 Astra             | 2026-12-11                                     | [Introducing GPT-6.3 Astra](https://openai.com/index/introducing-gpt-6-3-astra/)                                                    |
| Anthropic    | Claude Opus 5.5           | 2026-09-22                                     | [Introducing Claude Opus 5.5](https://www.anthropic.com/claude-opus-5-5)                                                            |
| Anthropic    | Claude Fable 5.2          | 2026-11-09                                     | [Introducing Claude Fable 5.2 and Mythos 5.2](https://www.anthropic.com/claude-fable-and-mythos-5-2)                                |
| Google       | Gemini 4 Neon             | 2026-11-18                                     | [Introducing Gemini 4 Neon](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/)     |
| Google       | Gemini 4 Carbon           | 2026-10-28 (발표), 2026-11-10 (일반 공개)      | [Introducing Gemini 4 Carbon](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-carbon/) |
| xAI          | Grok 4.7                  | 2026-09-21                                     | [Introducing Grok 4.7](https://spacexsi.com/news/grok-4-7)                                                                          |
| DeepSeek     | DeepSeek V4 Pro           | 2026-04-24 (Preview), 2026-08-13 (GA)          | [DeepSeek V4 Pro GA Release](https://api-docs.deepseek.com/news/news260813/)                                                        |
| DeepSeek     | DeepSeek V4.1 Flash 1214  | 2026-12-14                                     | [DeepSeek V4.1 Flash 1214](https://api-docs.deepseek.com/news/news261214/)                                                          |
| Alibaba      | Qwen4-Max                 | 2026-11-16                                     | [Qwen4-Max: Your New Teammate Has Arrived](https://qwen.ai/blog/qwen4-max)                                                          |
| Moonshot AI  | Kimi K3.1 Pro             | 2026-10-24                                     | [Introducing Kimi K3.1 Pro](https://www.kimi.com/en/blog/kimi-k3-1-pro)                                                             |
| Z.ai         | GLM-5.4                   | 2026-11-23                                     | [GLM-5.4: Toward Generalized Coding with Our First Loop Transformer](https://z.ai/blog/glm-5.4?lang=en)                             |
| Meta AI      | Muse Spark Open           | 2026-10-15                                     | [Introducing Muse Spark Open](https://research.meta.ai/blog/muse-spark-open)                                                        |
| MiniMax      | MiniMax M4                | 2026-12-04                                     | [MiniMax M4: The Intelligence Frontier Under Compute Constraints](https://www.minimax.io/blog/m4)                                   |
| MiniMax      | MiniMax M3.1 Flash        | 2026-10-19                                     | [MiniMax M3.1 Flash: Redefining Agent Performance and Cost](https://www.minimax.io/blog/minimax-m31f)                               |
| Mistral AI   | Mistral 5 Flash (Preview) | 2026-12-17                                     | [Mistral 5. Nano and Flash](https://mistral.ai/news/mistral-5/)                                                                     |
| Amazon       | Amazon Ergo 1.0           | 2026-12-01                                     | [Introducing Amazon Ergo](https://www.aboutamazon.com/amazon-ergo)                                                                  |
| Microsoft AI | MAI Thinking 1            | 2026-06-02 (발표), 2026-08-12 (Public Preview) | [Introducing MAI Thinking 1](https://microsoft.ai/news/introducing-mai-thinking-1/)                                                 |
| Microsoft AI | MAI Code 2                | 2026-11-17                                     | [Introducing MAI Code 2 and MAI Code 2 Flash](https://microsoft.ai/news/introducing-mai-code-2-and-mai-code-2-flash/)               |

이전 글을 작성한 지 불과 4개월밖에 지나지 않았지만, 그사이 정말 많은 모델이 출시되었다.

### AI의 발전과 그에 따른 변화

OpenAI와 Anthropic의 프론티어 모델들이 리만 가설, abc 추측과 같은 수학적 난제에 대한 증명을 생성했다는 소식도 접했다.

지난 11월에는 Anthropic의 수학자 Levent Alpöge가 Claude를 활용해 [리만 가설에 대한 증명](https://alpo.ge/remark.pdf)을 발표했으며,
이후 Lean FRO와 Mathlib 공동체의 검증을 통과했다.

그리고 12월에는 OpenAI 역시 abc 추측, 확장 리만 가설 등을 포함한 [12편의 수학 연구 논문](https://github.com/openai/math/blob/main/history.md)을 공개했다.

이 중 [확장 리만 가설](https://math.mit.edu/~drew/erh/)과 [abc 추측](https://math.mit.edu/~drew/abc/)에 대한 형식적 증명은 MIT의 Andrew
Sutherland가 수행한 독립적인 검증도 통과했다.

아직 학계의 최종적인 평가와는 구분할 필요가 있지만, AI가 인류의 오랜 수학적 난제 해결에 기여하고 있다는 점에서 상당히 인상적이었다.

하지만 종이와 연필, 칠판과 분필만으로도 위대한 업적을 만들어낼 수 있다고 생각했던 수학 분야에서조차, 이제는 AI에 투입할 수 있는 막대한 자본과 연산 자원이 연구 성과의 차이를 만들어낼 수 있다는 생각이 들었다.

여러모로 큰 충격이었다.

반면 보안에 대한 우려도 커지고 있다.

최근 AI를 활용한 암호분석 기술의 발전과 함께, `RSA`, `ECDSA`와 같은 기존 공개키 암호 체계의 장기적인 안전성과 `PQC(Post-Quantum Cryptography, 양자내성암호)`로의 전환에
대해서도 관심을 갖게 되었다.

실제로 지난 12월 2일,
NSA는 [양자내성암호(PQC)로의 전환을 즉각 가속화할 것을 권고](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/NSA-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/)
했다.

이에 Amazon, Anthropic, Apple, Cloudflare, Google, Meta, Microsoft, OpenAI, Oracle 등의 주요
기업들도 [PQC 전환을 지지하는 공동 성명](https://openai.com/index/joint-statement-post-quantum-cryptography/)을 발표했다.

Cloudflare는 [2027년까지 전체 제품을 PQC로 전환할 계획](https://blog.cloudflare.com/project-quantum-leap/)이며, Google Cloud
또한 [2029년까지의 PQC 전환 로드맵](https://cloud.google.com/blog/products/identity-security/pqc-in-plaintext-google-clouds-post-quantum-cryptography-roadmap)
을 공개했다.

물론 기존 암호 알고리즘이 당장 무력화되었다는 의미는 아니지만, AI와 양자컴퓨팅의 발전이 기존 보안 체계의 변화까지 가속화하고 있다는 점이 인상적이었다.

또한 AI를 활용한 해킹 시도와 개인정보 유출에 관한 뉴스를 이전보다 자주 접하게 되었다. AI의 발전이 생산성을 높이는 방향으로만 활용되는 것은 아니라는 점도 체감하고 있다.

[CrowdStrike의 2026 Global Threat Report](https://www.crowdstrike.com/en-us/press-releases/2026-crowdstrike-global-threat-report/)
에 따르면, AI를 활용하는 공격자의 활동은 전년 대비 89% 증가했다.

또한 [IBM의 2026 Cost of a Data Breach Report](https://newsroom.ibm.com/2026-07-29-ibm-study-one-in-four-malicious-breaches-are-ai-enabled%2C-costing-companies-6-million-on-average)
에 따르면, 악의적인 데이터 유출 사고 중 약 25%가 AI를 활용한 사고였으며, 이는 전년 대비 56% 증가한 수치다.

지난 11월에 발표된
[Google Threat Intelligence Group의 보고서](https://cloud.google.com/blog/topics/threat-intelligence/agentic-threat-activity-crosses-a-significant-threshold)
에서도 자율적인 AI 에이전트를 활용한 사이버 공격이 증가하고 있음을 확인할 수 있었다.

국내에서도 [개인정보보호위원회의 발표](https://m.korea.kr/news/policyNewsView.do?newsId=148976669)에 따르면,
2026년 1월부터 10월까지 개인정보 유출 신고 건수는 1,019건으로, 2025년 전체 신고 건수인 447건의 두 배를 넘어섰다.

물론 이러한 개인정보 유출 사고가 모두 AI로 인해 발생한 것은 아니다. 하지만 AI의 발전이 생산성을 향상시키는 방향뿐만 아니라,
사이버 공격의 효율성을 높이는 방향으로도 활용되고 있다는 점에서 보안에 대한 중요성이 이전보다 더욱 커지고 있음을 느꼈다.

대중들의 반응도 이전과는 많이 달라진 것 같다.

주변에서도 AI를 활용해 할 수 있는 일이 무엇인지 알아가고, 이를 실제 일상생활에 적용하는 모습을 이전보다 많이 볼 수 있었다.

## AI를 어떻게 바라봐야 할까

내가 알고 있는 범위에서는 현재의 프론티어 모델들도 아직 `Transformer`와 `Attention`을 기반으로 하는 구조에서 크게 벗어나지 않은 것으로 알고 있다.

다만 기존 구조를 개선하고, 학습 및 추론 과정에 더 많은 연산 자원을 활용하는 방향으로 발전하면서 모델의 성능이 크게 향상된 것 같다.

그러다 보니 내가 수행하는 작업에서도 어떤 모델을 사용하느냐에 따른 결과물의 차이를 크게 느끼게 되었다.

예를 들어, 내가 사용하는 환경에서는 GPT-6.2가 이전 모델에 비해 오히려 성능이 좋지 않다고 느꼈지만, GPT-6.3 Astra에서는 다시 만족스러운 결과를 얻을 수 있었다.

사실 이 부분이 가장 문제라고 생각한다.

모델의 성능을 객관적으로 비교하기 위해 다양한 벤치마크가 존재하지만, 그 수치가 실제 사용 경험을 얼마나 잘 반영하는지는 의문이다.

벤치마크가 모델을 선택하는 데 참고할 만한 지표라는 점은 분명하다. 하지만 결국 내가 수행하는 작업과 사용하는 환경에서 직접 모델을 사용해 봐야 그 성능을 체감할 수 있다.

심지어 같은 모델을 사용하더라도 시간이 지나면서 체감하는 성능이 달라지는 경우도 있었다.

참 이게 짜증나지만... 정확히 무엇이 달라졌는지 알기 어려운 상황에서 내가 판단할 수 있는 것은 결국 직접 사용하며 얻은 결과물과 경험뿐이다.

지난 글에서도 다음과 같이 이야기한 적이 있다.

> 하지만 여전히 잘못된 정보를 생성하거나 사용자의 의도를 잘못 이해할 수 있기 때문에, 결과에 대한 검증과 피드백은 사용자의 몫으로 남아 있다.

이 생각은 지금도 변하지 않았다.

따라서 아래의 생각 또한 여전히 유효하다고 생각한다.

> 결국 사용자의 능력에 따라, AI를 사용한 결과물의 차이가 유의미하게 드러난다.

모델의 성능이 향상될수록 더 좋은 결과물을 얻을 가능성은 높아지겠지만, 그 결과물이 실제로 좋은 결과물인지 판단하는 것은 또 다른 문제이기 때문이다.

## 현재 구독 중인 서비스

현재 구독하고 있는 서비스는 다음과 같다.

- OpenAI의 ChatGPT Plus
- MAI Code 2를 사용해 보기 위한 GitHub Copilot

사실 구글 검색을 그대로 사용하고 싶었다.

하지만 AI를 통해 여러 검색을 동시에 수행하고, 그 결과를 종합하여 정리된 답변을 얻을 수 있다는 점에서 기존 검색 방식으로 돌아가기 어려워졌다.

특히 궁금한 내용을 검색하고, 그 결과를 바탕으로 추가 질문을 이어갈 수 있다는 점에서 편리함을 많이 느끼고 있다.

오히려 ChatGPT Plus를 구독하면서 ChatGPT를 일상생활에서 자주 사용하게 되었고, 개발을 위한 Codex의 사용 빈도는 상대적으로 줄어들었다.

물론 응답 결과가 의심스러울 경우에는 해당 출처에 직접 들어가 내용을 확인하거나 추가 질문을 한다.

하지만 현재 사용 중인 모델에서는 이전에 비해 환각을 경험하는 일이 줄어들었고, 그에 따라 응답 결과를 직접 확인하는 빈도도 자연스럽게 줄어들었다.

**하지만 또 결과 품질이 낮아질 경우 내가 그걸 느끼고 확인하게 될지는 모르겠다.**

AI의 성능이 향상되면서 결과물에 대한 신뢰도는 높아졌지만, 그만큼 내가 결과물을 의심하고 검증하는 과정은 줄어들고 있다.

편리함을 얻는 동시에 잘못된 결과를 알아차리지 못할 가능성도 커질 수 있다는 점에서, 마냥 긍정적으로만 바라볼 수는 없는 부분이라고 생각한다.

## 현재 사용 중인 모델과 도구

현재 주로 사용하고 있는 모델은 GPT-6.3 Astra이며, MAI Code 2도 종종 테스트하고 있다.

개발 도구의 경우 기존에는 [oh-my-pi](https://omp.sh/)를 사용하고 있었지만, 업데이트가 잦아지고 설치 용량도 점점 커지는 것이 부담스러워 지금은 사용하지 않고 있다.

그렇게 되면서 현재는 각 모델 제공사의 공식 CLI를 [Herdr](https://herdr.dev/)를 통해 사용하는 방식으로 전환하게 되었다.

서드파티 AI 에이전트도 다양한 기능을 제공하지만, 내가 사용하는 모델이나 서비스와의 공식적인 연동이 지원되지 않는 경우가 있었다.

그래서 지금은 하나의 도구에서 모든 모델을 사용하기보다는, 각 모델 제공사의 공식 CLI를 사용하는 방식을 선호하고 있다.

물론 모든 면에서 공식 CLI가 더 좋다고 생각하는 것은 아니다.

기존 도구에서 편리하게 사용하던 기능이 그리운 경우도 있고, 필요한 기능이 공식 CLI에 존재하지 않는 경우도 있다.

최근에는 그런 기능이 필요할 때 직접 만들어 사용하는 경우가 많아졌다.

## 개발할 때 AI를 어떻게 활용하는가

요즘에는 AI를 활용해 내게 필요한 도구를 직접 만들어 사용하는 일이 많아졌다.

그중 최근에 만든 도구는 `Catppuccin Iced Americano`와 `zc CLI`다.

두 프로젝트 모두 기존에 사용하던 도구에서 느꼈던 불편함을 해결하기 위해 시작했다.

각 프로젝트에서 어떤 작업을 AI에게 맡겼고, 어떤 부분을 직접 설계하고 결정했는지 정리해 보았다.

### Catppuccin Iced Americano

- [Catppuccin Iced Americano](https://bossm0n5t3r.github.io/catppuccin-iced-americano/)

#### 어떤 문제가 있었는가?

기존에 [Catppuccin Latte](https://catppuccin.com/palette/) 테마를 좋아해서 사용하고 있었지만, 적녹색약인 내가 보기에는 구분하기 어려운 색상들이 있었다.

다른 테마를 찾아 사용할 수도 있었겠지만, 기존 테마의 분위기를 유지하면서 내가 구분하기 어려운 색상만 변경하고 싶었다.

그래서 직접 테마를 만들어 사용하게 되었다.

#### AI에게 어떤 작업을 맡겼는가?

- 기존 테마의 색상 팔레트 분석
- 적녹색약의 관점에서 구분하기 어려울 수 있는 색상 추출
- 대체할 수 있는 색상 후보 추천
- 색상 간 대비 계산
- 새로운 포트 추가 시 초기 설정 작업

색상 팔레트를 구성하는 데 필요한 도메인 지식과 반복적인 작업에서 주로 AI의 도움을 받았다.

#### 어떤 부분을 직접 설계하고 결정했는가?

핵심이 되는 테마의 방향과 색상 팔레트는 직접 설계했다.

AI가 추천한 색상 후보들 중에서 실제로 내가 구분하기 어려운 색상들을 확인하고, 사용할 색상을 직접 선별하였다.

색상 대비에 대한 수치도 참고했지만, 최종적으로 어떤 색상을 사용할지는 직접 결정했다.

#### 생성된 결과를 어떻게 검증했는가?

말 그대로 나를 위한 테마이기 때문에 최종적인 기준은 '내가 보기 쉬운가' 하나였다.

아무리 색상 대비에 대한 수치가 좋더라도 실제로 내가 사용하기 불편하다면 의미가 없기 때문이다.

#### AI 없이 개발했을 때와 어떤 차이가 있었는가?

만약 AI 없이 개발했다면, 색상 팔레트에 대한 도메인 지식이나 색상 대비 계산 방법을 전혀 모른 채 무식하게 색상을 찍어보고 확인했을 것 같다.

물론 그런 시도를 계속하다 보면 언젠가는 내가 원하는 팔레트에 접근할 수 있었겠지만, 아마 시도할 엄두조차 내지 못했을 것이다.

이 프로젝트에서는 AI가 단순히 개발 시간을 단축해 준 것을 넘어, 기존에는 시도하기 어려웠던 일을 시작할 수 있도록 도와주었다는 점에서 의미가 있었다.

### zc CLI

- [zc CLI](https://github.com/bossm0n5t3r/tools/tree/master/zc)

#### 어떤 문제가 있었는가?

기존에 [oh-my-pi](https://omp.sh/)를 사용하면서 가장 자주 사용했던 기능 중 하나가 `omp commit`이었다.

하지만 공식 CLI를 중심으로 개발 환경을 변경하면서, 해당 기능을 공식 CLI를 통해 사용할 수 있도록 직접 구현하고 싶었다.

또한 기존 `omp commit`에서는 특정 모델을 지정할 수 있었지만, 커밋 메시지를 생성하는 템플릿을 내가 원하는 방식으로 수정하기에는 어려운 부분이 있었다.

그래서 모델과 템플릿을 원하는 방식으로 구성할 수 있는 CLI를 직접 만들게 되었다.

#### AI에게 어떤 작업을 맡겼는가?

- 커밋 메시지 생성을 위한 템플릿 프롬프트 추천
- 초기 CLI 구조 작성
- CLI의 백엔드 연동 구조에 대한 설계 피드백
- 코드 리뷰 및 구현에 대한 피드백

초기 프로젝트 구조를 만드는 과정과 내가 설계한 구조를 검토하는 과정에서 주로 AI를 활용했다.

#### 어떤 부분을 직접 설계하고 결정했는가?

CLI의 전체적인 스펙과 동작 방식은 직접 설계하고 결정했다.

AI를 활용해 초기 CLI 구조를 작성한 이후에는 직접 코드를 수정하며 개발하였다.

#### 생성된 결과를 어떻게 검증했는가?

실제 `git diff`와 생성된 커밋 메시지를 비교하며, 변경 사항이 커밋 메시지에 올바르게 반영되었는지 확인하였다.

이 과정에서 다른 AI 모델을 활용한 교차 검토도 진행했지만, 최종적으로는 직접 결과물을 확인하였다.

#### AI 없이 개발했을 때와 어떤 차이가 있었는가?

우선 [Rust](https://rust-lang.org/)를 사용해 CLI를 개발한다는 것 자체가 진입 장벽이었을 것이다.

또한 내가 설계한 백엔드 구조에 대해 다른 관점에서 피드백을 받거나 설계의 장단점을 검토하기 어려웠을 것이다.

AI를 활용하면서 초기 구현에 필요한 부담을 줄이고, 내가 실제로 필요로 하는 기능과 구조에 대해 고민하는 데 더 집중할 수 있었다.

### 그 밖의 활용

그 밖에도 사이드 프로젝트를 진행하면서 기존 코드의 전체적인 구조를 파악하거나, 리팩터링을 진행할 때 AI를 자주 활용하고 있다.

특히 기존에 작성한 코드를 다시 살펴볼 때, 내가 생각하지 못했던 관점에서 구조나 개선 방향에 대한 피드백을 받을 수 있다는 점이 좋았다.

물론 AI가 제안한 구조나 개선 방향을 그대로 적용하는 것은 아니다.

실제 프로젝트에서 해당 변경이 필요한지, 내가 의도한 방향과 일치하는지 판단한 후 적용하고 있다.

## 여전히 유지하고 있는 원칙

확실히 이전보다 AI가 생성한 결과물에 대한 신뢰도가 높아졌다.

실제로 AI를 활용해 개발했을 때 생성된 결과물을 직접 수정해야 하는 일도 이전보다 줄어들었다.

하지만 개인적인 공부만큼은 여전히 놓지 않고 있다.

**직접 구현해 보고 고민하는 과정에서 얻는 지식과 경험은 단순히 결과물을 얻는 것과는 다르다는 것을 많이 느꼈기 때문이다.**

### 생산성을 위한 개발과 학습을 위한 개발

최근에는 PQC가 어떤 방식으로 동작하는지 궁금해 FIPS 문서를 읽으며 Python으로 관련 알고리즘을 직접 구현하고 있다.

| 표준                                                  | 알고리즘 | 용도      |
|-------------------------------------------------------|----------|-----------|
| [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) | ML-KEM   | 키 캡슐화 |
| [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) | ML-DSA   | 전자서명  |
| [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final) | SLH-DSA  | 전자서명  |

물론 테스트 코드 생성과 같은 반복적인 작업에는 AI를 활용하지만, 핵심 알고리즘만큼은 직접 구현하고 있다.

실제 서비스에서 PQC 알고리즘을 사용하는 것이 목적이라면, 직접 구현하기보다는 검증된 기존 라이브러리를 활용하는 것이 합리적일 것이다.

하지만 지금 나의 목적은 결과물을 얻는 것이 아니라 해당 알고리즘의 동작 원리를 이해하는 것이다.

그렇기 때문에 시간이 더 걸리더라도 직접 구현하는 방식을 선택했다.

또한 개인 CLI를 직접 개발하거나 [Rust](https://rust-lang.org/)와 [Axum](https://github.com/tokio-rs/axum)을 활용한 백엔드 개발도 공부하고 있다.

이처럼 같은 개발 작업이라도 그 목적이 무엇인가에 따라 AI를 활용하는 방식은 달라질 수 있다고 생각한다.

생산성이 중요한 작업에서는 AI를 적극적으로 활용하고, 학습이 목적인 작업에서는 내가 이해하고자 하는 핵심적인 부분을 직접 구현하려고 한다.

### 학습 과정에서의 AI 활용

그렇다고 해서 학습 과정에서 AI를 사용하지 않는 것은 아니다.

이전에는 새로운 분야를 공부할 때 무엇부터 시작해야 할지, 어떤 순서로 학습해야 할지 고민하는 데 많은 시간을 소비했다.

특히 내가 무엇을 모르는지조차 알기 어려운 분야에서는 학습 방향을 설정하는 것부터 어려웠다.

지금은 AI의 도움을 받아 학습 커리큘럼을 설계하고, 필요한 개념이나 참고 자료를 찾아보면서 이러한 어려움을 많이 줄일 수 있게 되었다.

또한 내가 이해한 내용이 맞는지 확인하거나, 직접 작성한 코드에 대해 피드백을 받는 과정에서도 AI를 활용하고 있다.

학습 과정에서 AI를 활용하는 것과 학습 과정 자체를 AI에게 맡기는 것은 다르다고 생각한다.

AI의 도움으로 학습에 필요한 진입 장벽은 낮추되, 내가 직접 이해하고 고민하는 과정은 유지하려고 한다.

## 마무리

처음에는 AI Native라는 단어에 강한 거부감을 느꼈다.

하지만 우리가 이미 디지털 기술을 일상적으로 사용하는 시대에 살고 있다는 것을 생각해 보니, AI Native 또한 자연스러운 시대의 흐름일 수 있겠다는 생각이 들었다.

그렇다면 이제는 그 흐름을 어떻게 받아들이고 적응할 것인지를 고민해야 한다.

디지털 시대에도 우리는 여전히 책을 읽고, 직접 글을 쓰고, 스스로 고민한다. AI Native 시대에도 마찬가지라고 생각한다.

최근에는 AI에게 맡길 수 있는 일이 점점 더 많아지고 있다. 하지만 할 수 있는 일을 맡기는 것과, 내가 직접 해야 할 일을 맡기는 것은 다르다.

앞으로 AI가 얼마나 더 발전할지는 모르겠지만, 적어도 학습의 본질만큼은 놓치지 않고 싶다.
