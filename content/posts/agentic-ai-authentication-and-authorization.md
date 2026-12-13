+++
date = 2026-12-01T00:00:00+09:00
lastmod = 2026-12-13
title = "Agentic AI의 인증과 인가: OAuth 2.0에서 Human-in-the-Loop까지"
authors = ["Ji-Hoon Kim"]
tags = ["Agentic AI", "Security", "OAuth", "OIDC", "MCP", "Authorization"]
presentation = true
toc = false
+++

## 개요

2026년 11월 28일 OWASP Korea Day 2026에 참석했다.

여러 세션 중 AWS 신은수 아키텍트님의 「안전한 Agentic AI 구성 및 사용을 위한 인증 및 권한 관리」 발표가 특히 인상 깊었다.

마침 OAuth Authorization Server 구축과 MCP Server의 인증·인가 연동에 대해 고민하고 있었기에 더욱 유익한 시간이었다.

---

## 글의 범위

발표를 들으며 기록한 키워드를 바탕으로 OAuth 2.0, OpenID Connect, MCP 등의 공식 기술 명세를 참고하여 Agentic AI 환경의 인증·인가를 정리하고자 한다.

- 행사: [OWASP Korea Day 2026](https://www.owaspkr.org/2026/)
- 발표: 안전한 Agentic AI 구성 및 사용을 위한 인증 및 권한 관리
- 발표자: 신은수 (AWS)
- 일시: 2026년 11월 28일 11:25 ~ 12:00

이 글은 발표 원본이 아닌 개인 필기와 추가 학습을 바탕으로 재구성한 글이다. AWS 고유 인증 방식은 제외하고 벤더 중립적인 기술에 집중했다. 예시와 설계 제안은 발표자의 설명을 그대로 재현한 것이 아니다.

---

## Agentic AI의 특성

| 키워드                             | 의미                             |
|------------------------------------|----------------------------------|
| Automation (자동화)                | 사용자 개입 없이 작업 수행       |
| Autonomy (자율성)                  | 목표와 상황에 따라 판단하고 실행 |
| Delegation (위임)                  | 다른 주체의 권한을 위임받아 행동 |
| Tool Use (도구 사용)               | 외부 API, MCP Tool 등 활용       |
| Long-running Execution (장기 실행) | 사용자가 부재 중이어도 작업 지속 |

---

## Agent의 인증·인가가 중요한 이유

Agent는 사용자의 직접적인 개입 없이도 도구를 선택하고 여러 시스템을 호출할 수 있다.

- **Authentication:** 실제로 요청하는 주체는 누구인가?
- **Authorization:** 해당 주체가 이 작업을 수행할 권한이 있는가?
- **Delegation:** 누구의 권한을 위임받아 행동하는가?
- **Auditability:** 실제로 누가 어떤 작업을 수행했는가?

사용자 Identity와 Agent Identity를 구분하고, 각 실행 단계에서 필요한 권한만 허용해야 한다.

---

## 세 가지 인증·인가 패턴

| 패턴 | 대표 방식                 | 권한의 출처             |
|------|---------------------------|-------------------------|
| 2LO  | Client Credentials        | Client 자신의 권한      |
| 3LO  | Authorization Code + PKCE | 사용자가 위임한 권한    |
| OBO  | Token Exchange            | 기존 사용자 권한의 위임 |

2LO, 3LO, OBO는 패턴을 설명하는 용어이지 독립적인 OAuth Grant Type의 공식 명칭은 아니다. OBO의 세부 동작은 구현마다 다를 수 있다.

---

## 2LO (Two-Legged OAuth)

**사용자의 개입 없이 Agent 자신의 권한으로 실행하는 방식.**

- M2M (Machine-to-Machine) 인증·인가
- 대표적으로 Client Credentials Grant 사용
- Confidential Client가 자신의 자격증명으로 인증
- 배치, 스케줄러, 백그라운드 작업 등에 활용

사용 가능한 Client 인증 방식:

- Client Secret
  - `client_secret_basic`
  - `client_secret_post`
  - `client_secret_jwt`
- `private_key_jwt`
- mTLS

---

## Client Credentials와 Private Key JWT

두 기술은 해결하는 문제가 다르다.

| 개념                     | 역할                                      |
|--------------------------|-------------------------------------------|
| Client Credentials Grant | 어떤 Grant로 토큰을 발급받는가?           |
| `private_key_jwt`        | Client가 자신의 신원을 어떻게 증명하는가? |

Client Credentials Grant에 JWT Assertion이 필수인 것은 아니다. 여기서는 [RFC 7523](https://www.rfc-editor.org/rfc/rfc7523#section-2.2)
기반의 JWT Client 인증을 결합한 사례를 살펴본다.

---

## 2LO: 토큰 발급 흐름

```text
Agent                    Authorization Server
  |                             |
  |-- Client Credentials ------>|
  |   + Signed JWT Assertion    |
  |                             | Client 및 Scope 검증
  |<------- Access Token -------|
  |                             |
  |-- Access Token ------------> Resource Server
```

Agent는 자신의 Private Key로 Assertion을 서명한다. Authorization Server는 등록된 공개키로 이를 검증하고, 허용된 권한을 바탕으로 Access Token을 발급한다.

---

## 2LO: Token Endpoint 요청

다음은 설명을 위한 요청 파라미터 예시다. 실제 폼 값은 URL 인코딩한다.

```text
POST /token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials
&client_id=agent-service
&scope=projects:read
&client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer
&client_assertion=<SIGNED_JWT>
```

JWT Assertion은 Client 인증에 쓰이며, 발급받는 Access Token과는 별개의 토큰이다.

---

## JWT Assertion 검증

| Claim | 검증 목적                                     |
|-------|-----------------------------------------------|
| `iss` | Self-issued Assertion의 경우 Client ID        |
| `sub` | Client 인증 시 Client ID                      |
| `aud` | 대상 Authorization Server                     |
| `exp` | 만료 시각                                     |
| `jti` | 고유 식별자 (RFC 7523: 선택, OIDC Core: 필수) |

여기서 다루는 `private_key_jwt` 방식은 Client가 직접 JWT Assertion을 생성하고 서명하는 Self-issued Assertion 방식이다.

[RFC 7521](https://www.rfc-editor.org/rfc/rfc7521#section-5.2)과
[RFC 7523](https://www.rfc-editor.org/rfc/rfc7523#section-3)에 따라 이 경우 `iss`와 `sub`는 모두 `client_id`를 사용한다.

---

## JWT Assertion: RFC와 OIDC의 차이

[OpenID Connect Core §9](https://openid.net/specs/openid-connect-core-1_0.html#ClientAuthentication)는
`private_key_jwt`에서 `iss`와 `sub`가 모두 `client_id`여야 한다(MUST)고 직접 규정하며,
`jti`도 필수(REQUIRED)로 두고 원칙적으로 한 번만 사용하도록 요구한다.

서명과 Claim을 검증하고, 적용하는 명세와 정책에 따라 `jti` 사용 이력을 확인하여 Replay Attack을 방어한다.

`jti`가 있다는 사실만으로 재사용 방지가 보장되지는 않는다.

---

## Agent의 공개키 관리

Agent는 Private Key를 안전하게 보관하고 공개키만 Authorization Server에 등록한다.

- 직접 공개키 등록 또는 등록된 `jwks_uri` 활용
- JWKS (JSON Web Key Set): 키를 JSON 형태로 제공하는 형식
- `kid` (Key ID): 검증할 키 식별 및 Key Rotation에 활용

JWT에 포함된 임의의 키 URL을 신뢰하지 않고, 사전에 설정된 신뢰 관계에 따라 검증한다.

---

## 공개키의 소유자와 검증 주체

| 키 소유자            | 검증 주체            | 용도                  |
|----------------------|----------------------|-----------------------|
| Agent / Client       | Authorization Server | JWT Assertion 검증    |
| Authorization Server | Resource Server      | JWT Access Token 검증 |

같은 JWKS 형식을 사용하더라도 키의 소유자와 목적은 다르다. Opaque Access Token을 사용하는 경우에는 Introspection 등 다른 검증 방식이 사용될 수 있다.

---

## 3LO (Three-Legged OAuth)

**사용자가 인가한 권한을 바탕으로 Client가 리소스에 접근하는 방식.**

- 대표적으로 Authorization Code Grant + PKCE 사용
- 브라우저 기반 사용자 인증 및 필요한 경우 권한 동의 (Consent)
- 사용자별 데이터에 대한 Delegated Access
- Refresh Token이 발급되면 정책에 따라 비대화형 실행 가능

사용자가 가진 모든 권한이 Client에 위임되는 것은 아니다.

---

## 3LO: 인가 흐름

```text
1. Client -> Browser -> Authorization Server
2. User: 로그인 및 필요한 권한 동의
3. Authorization Server -> Client: Authorization Code
4. Client -> Token Endpoint: Code + PKCE Verifier
5. Token Endpoint -> Client: Access Token
6. Client -> Resource Server: Access Token
```

Client는 사용자의 비밀번호를 직접 받는 대신 Authorization Server를 통해 인가를 수행한다.

---

## PKCE (Proof Key for Code Exchange, RFC 7636)

**Authorization Code 탈취 및 코드 주입 공격에 대응하기 위한 기술.**

- 인가 요청마다 새로운 암호학적 난수로 `code_verifier` 생성
- `S256` 방식으로 `code_challenge` 계산
- Authorization Request에는 Challenge를 전달
- Token Endpoint에서 원본 Verifier 검증

```text
code_challenge = BASE64URL(SHA256(code_verifier))
```

---

## PKCE: 검증 흐름

```text
Client                       Authorization Server
  |-- code_challenge, S256 -------->|
  |<------- Authorization Code -----|
  |-- Code + code_verifier -------->|
  |                                 | Challenge 비교
  |<--------- Access Token ---------|
```

Authorization Code만 탈취해서는 원본 Verifier 없이 교환하기 어렵다.

[RFC 9700](https://www.rfc-editor.org/rfc/rfc9700#section-2.1.1)에 따르면 Public Client는 PKCE를 사용해야 하고 Confidential Client에도
사용을 권장한다. PKCE는 발급된 Access Token 자체를 보호하는 기술은 아니다.

---

## IdP와 Authorization Server

| 구성 요소               | 역할                               |
|-------------------------|------------------------------------|
| Identity Provider (IdP) | 사용자 신원 확인 및 인증 결과 제공 |
| Authorization Server    | 인가 정책 평가 및 토큰 발급        |
| Resource Server         | 토큰 및 리소스 접근 권한 검증      |
| OAuth Client            | 토큰을 요청하고 리소스를 호출      |

Google, Microsoft Entra ID, Okta, Keycloak 등이 IdP 역할을 수행할 수 있다. IdP와 Authorization Server는 논리적으로 역할이 다르지만 하나의 시스템에서 제공할
수도 있다.

---

## OAuth와 OpenID Connect

- OAuth 2.0: 리소스 접근 권한을 위임하기 위한 프레임워크
- OpenID Connect (OIDC): OAuth 2.0 위에 구축된 사용자 인증 계층

| 토큰          | 주요 목적                               |
|---------------|-----------------------------------------|
| Access Token  | Resource Server에 대한 접근 인가        |
| ID Token      | Client에 사용자 인증 결과 전달          |
| Refresh Token | Token Endpoint에서 새 Access Token 요청 |

ID Token을 API 접근용 Access Token으로 사용하지 않는다.

---

## Scope와 최소 권한

사용자가 가진 권한과 Agent에게 위임하는 권한을 분리한다.

```text
User 권한 : projects:read, projects:write, projects:delete
Agent 권한: projects:read
Tool      : get_project
```

Resource Server는 Scope뿐 아니라 사용자 권한, 테넌트, 리소스 소유권 등 실제 접근 정책도 검증해야 한다.

**OAuth Scope만으로 모든 비즈니스 인가가 해결되는 것은 아니다.**

---

## RAR (Rich Authorization Requests, RFC 9396)

Scope는 `projects:delete`처럼 거친 단위의 문자열이다. RAR은 `authorization_details`로 구조화된 세부 인가를 요청한다.

```json
{
  "authorization_details": [
    {
      "type": "project_action",
      "actions": [
        "delete"
      ],
      "locations": [
        "https://api.example.com"
      ],
      "identifier": "project-42"
    }
  ]
}
```

"특정 프로젝트 하나를 삭제"하는 것과 같은 세부 인가 내용을 구조화하여 요청하고 전달할 수 있다. `type`과 세부 필드는 서비스가 정의한다.

인가된 `authorization_details`는 Access Token 또는 Token Introspection 응답 등을 통해 Resource Server에 전달할 수 있다.

다만 RAR 자체가 특정 Tool의 실행 직전 사용자 승인이나 일회성 실행을 보장하지는 않는다. 필요한 경우 별도의 HITL 및 재사용 방지 정책을 구현해야 한다.

---

## Refresh Token과 장기 실행

- 사용자 재로그인 없이 새 Access Token 발급 가능
- 장기 실행 Agent에 유용하지만 발급 여부는 정책에 따라 결정
- 안전한 저장, 만료 및 폐기 정책 필요
- Public Client의 Refresh Token에는 Rotation 또는 Sender Constraint 적용
  ([RFC 9700](https://www.rfc-editor.org/rfc/rfc9700#section-2.2.2))

Refresh Token이 있다는 이유만으로 무기한 실행이 허용되는 것은 아니다.

---

## MCP와 OAuth

HTTP 기반 MCP의 인가 흐름은 앞서 본 3LO와 PKCE를 그대로 활용한다.

- Protected Resource Metadata 및 Authorization Server Metadata 발견
- Authorization Code + PKCE 흐름
- `resource`를 통해 접근 대상 MCP Server 지정 (인가 요청과 토큰 요청 모두 필수)
- MCP Server의 토큰 대상 및 권한 검증

참고: [MCP Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [RFC 9728](https://www.rfc-editor.org/rfc/rfc9728), [RFC 8707](https://www.rfc-editor.org/rfc/rfc8707)

---

## MCP Client 등록

MCP Client는 처음 보는 Authorization Server와도 연동해야 하므로, `client_id`를 어떻게 얻는지가 실무에서 까다로운 문제다.

| 방식                        | 특징                                              |
|-----------------------------|---------------------------------------------------|
| Pre-registration            | 사전에 등록된 Client 정보 사용                    |
| Client ID Metadata Document | HTTPS URL을 `client_id`로 사용, 메타데이터를 게시 |
| Dynamic Client Registration | RFC 7591 기반 런타임 등록                         |

2026-07-28 MCP 명세에서 모든 등록 방식을 지원하는 Client에 권장하는 선택 순서는 다음과 같다.

1. Pre-registration (등록된 정보가 있는 경우)
2. Client ID Metadata Document (CIMD)
   - `client_id_metadata_document_supported` 확인
3. Dynamic Client Registration (DCR)
   - `registration_endpoint` 확인
4. 사용자가 Client 정보를 직접 입력
   - 다른 등록 방식을 사용할 수 없는 경우

DCR은 해당 MCP 명세에서 Deprecated되었으며 하위 호환을 위해 유지된다. 이는 RFC 7591 자체가 폐기되었다는 의미는 아니다.

참고: [MCP Client Registration](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration)

---

## OBO (On-Behalf-Of)

**기존 사용자 권한을 기반으로 중간 서비스나 Agent가 다른 서비스를 호출하는 패턴.**

- 기존 위임 관계 및 인가 정책에 기반해 새로운 토큰 요청
- 대상 서비스에 맞는 Audience, Scope, 짧은 수명 적용 가능
- 교환할 때마다 사용자 동의가 필요한 것은 아님
- 기존 인가를 벗어나는 권한은 별도 승인이나 정책 검증 필요

OAuth 2.0 Token Exchange (RFC 8693)는 이를 구현하는 방법 중 하나다. 예를 들어 Microsoft Entra ID의 OBO는 RFC 8693이 아니라 JWT Bearer Grant
(`urn:ietf:params:oauth:grant-type:jwt-bearer`)에 `requested_token_use=on_behalf_of`를 지정하는 방식을 사용한다.

---

## OBO: MCP Server의 Backend API 호출

```text
MCP Client -- Token A --> MCP Server
                              |
                              | Token Exchange
                              v
                      Authorization Server
                              |
                              | Token B
                              v
                         MCP Server
                              |
                              v
                          Backend API
```

- Token A: MCP Server를 대상으로 발급
- Token B: Backend API를 대상으로 별도 발급

최초 사용자 인증에 IdP를 활용할 수 있지만, 교환마다 다시 로그인할 필요는 없다.

---

## Token Passthrough는 명세상 금지

```text
MCP Client -- Token A --> MCP Server -- Token A --> Backend API
```

위와 같이 MCP용 토큰을 다른 API로 그대로 전달하면 토큰의 대상과 신뢰 경계가 흐려진다. MCP 명세는 이를 권장 사항이 아니라 **명시적으로 금지(MUST NOT)** 한다.

- MCP Server는 자신을 대상으로 발급된 토큰만 수용
- Downstream API의 토큰은 해당 API를 대상으로 별도 확보
- Token Exchange 또는 독립적인 인가 흐름 활용

참고: [MCP Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [MCP Security Best Practices](https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices)

---

## Confused Deputy 문제

MCP Server가 Third-party API에 접근하는 프록시로 동작할 때, 자신에게 부여된 권한이 다른 Client에 의해 의도치 않게 사용되는 Confused Deputy 문제가 발생할 수 있다.

다음 조건이 함께 충족되는 상황을 고려한다.

- MCP Proxy Server가 외부 Authorization Server에 대해 정적인 Client ID를 사용
- MCP Client의 Dynamic Client Registration 허용
- 외부 Authorization Server가 이전 사용자 동의를 쿠키로 기억
- MCP Proxy Server에 Client별 사용자 동의 검증이 없음

---

## Confused Deputy: 공격 시나리오

1. 사용자가 이전에 정상 MCP Client를 통해 Third-party API에 동의
2. Third-party Authorization Server가 이전 동의를 쿠키로 기억
3. 악의적인 MCP Client가 공격자의 Redirect URI를 등록
4. 공격자가 사용자의 인가 요청을 유도
5. 기존 동의로 인해 새로운 동의 화면이 생략됨
6. Authorization Code가 공격자에게 전달될 수 있음

MCP Proxy Server가 가진 신뢰와 권한이 악의적인 Client에 의해 오용되는 것이다.

---

## Confused Deputy: 대응 방안

- MCP Client별 사용자 동의 관리
- 외부 서비스의 동의와 MCP Client별 동의를 구분
- 등록된 Redirect URI의 엄격한 검증
- `state`를 통한 인가 요청과 콜백의 연결 및 검증
- 사용자 세션과 인가 요청의 안전한 연결

외부 Authorization Server에서 이미 동의했다는 이유만으로 새로운 MCP Client의 접근을 허용해서는 안 된다.

참고: [MCP Security Best Practices](https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices)

---

## OAuth 2.0 Token Exchange (RFC 8693)

기존 보안 토큰을 바탕으로 새로운 보안 토큰을 요청하는 표준 프로토콜이다.

| 주요 파라미터        | 역할                                         |
|----------------------|----------------------------------------------|
| `subject_token`      | 교환의 기반이 되는 토큰 (누구를 대신하는가?) |
| `subject_token_type` | Subject Token 유형                           |
| `actor_token`        | 대신 행동할 주체의 토큰 (선택)               |
| `actor_token_type`   | Actor Token 유형 (Actor Token 제공 시 필수)  |

요청 Client의 인증과 Actor의 신원은 별개의 검증 대상이다.

---

## Token Exchange: 대상과 권한 지정

| 파라미터               | 역할                        |
|------------------------|-----------------------------|
| `resource`             | 대상 리소스의 URI           |
| `audience`             | 대상 서비스의 논리적 식별자 |
| `scope`                | 새 토큰에 요청할 권한       |
| `requested_token_type` | 원하는 발급 토큰 유형       |

대상과 권한을 요청하는 것만으로 인가되는 것은 아니다. Authorization Server가 허용 여부를 판단한다.

---

## Token Exchange: 요청 예시

```text
POST /token

grant_type=urn:ietf:params:oauth:grant-type:token-exchange
&subject_token=<USER_TOKEN>
&subject_token_type=urn:ietf:params:oauth:token-type:access_token
&actor_token=<AGENT_TOKEN>
&actor_token_type=urn:ietf:params:oauth:token-type:access_token
&resource=https://api.example.com
&scope=projects:read
```

Client 인증 및 URL 인코딩은 설명의 편의를 위해 생략했다. Actor Token을 제출한다고 해서 위임이 자동으로 허용되지는 않는다.

---

## Authorization Server의 교환 검증

**누가 요청하는가? → 요청해도 되는가?**

- 요청 Client 인증 및 Subject / Actor Token의 유효성 검증
- Issuer, Audience, 만료 및 서명 등 토큰 유형에 맞는 검증
- Client의 교환 권한과 Subject–Actor 간 위임 관계 확인
- 대상 리소스와 요청 Scope의 허용 여부 확인
- 권한 상승 방지, 교환 결과 기록

단순히 유효한 토큰을 보유했다는 이유로 교환을 허용하면 안 된다.

---

## Impersonation vs Delegation

| Impersonation (사칭)              | Delegation (위임)             |
|-----------------------------------|-------------------------------|
| 다른 주체인 것처럼 행동           | 다른 주체를 대신하여 행동     |
| 실행 주체가 드러나지 않을 수 있음 | 위임자와 실제 Actor 구분 가능 |

Impersonation도 RFC 8693에서 다루는 정당한 인가 의미 중 하나다. 다만 Agent 환경에서는 책임 추적을 위해 Delegation을 우선 고려할 수 있다.

---

## Delegation of Authority (DoA)

- Delegation of Authority: 정해진 범위 내에서 다른 주체에게 행동할 권한을 부여
- Acting on Behalf: 위임받은 범위에서 다른 주체를 대신해 행동
- Subject와 Actor를 구분하여 권한의 출처와 실제 실행 주체를 표현

DoA와 Acting on Behalf는 일반적인 권한 위임 개념이다. RFC 8693에 정의된 별도 Grant나 Claim 이름은 아니다.

---

## Subject와 Actor

| Claim     | 의미                                           |
|-----------|------------------------------------------------|
| `sub`     | 토큰이 나타내는 주체                           |
| `act`     | 위임을 받아 실제로 행동하는 Actor              |
| `may_act` | Subject를 대신해 행동할 수 있도록 허용된 Actor |

`may_act`는 위임 정책 판단에 활용할 수 있지만, 그 자체만으로 모든 교환이나 리소스 접근을 허용하지는 않는다.

---

## Delegation: JWT 예시

다음은 설명에 필요한 Claim만 발췌한 예시다.

```json
{
  "sub": "user-123",
  "aud": "https://api.example.com",
  "scope": "projects:read",
  "act": {
    "sub": "agent-001"
  }
}
```

User의 권한을 기반으로 Agent가 행동한다는 사실을 토큰에서 표현할 수 있다. 실제 JWT 발급 시에는 `iss`, `exp` 등 필요한 Claim과 서명이 추가된다.

---

## Delegation Chain (위임 체인)

```text
User -> Agent A -> Agent B -> Resource Server
```

```json
{
  "sub": "user-123",
  "act": {
    "sub": "agent-b",
    "act": {
      "sub": "agent-a"
    }
  }
}
```

가장 바깥쪽 `act`는 현재 Actor이고, 안쪽 `act`는 이전 Actor의 이력이다. [RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693#section-4.1)에
따라 접근 제어에는 최상위 Claim과 현재 Actor만 사용해야 한다(MUST). 이전 Actor는 정보 제공용일 뿐이며 **접근 제어 판단에 사용해서는 안 된다.**

---

## 위임 체인의 길이 제한

위임 단계가 늘어날수록 권한 전달 및 추적이 복잡해질 수 있다.

설계 시 다음과 같은 정책을 고려할 수 있다.

- 최대 위임 깊이 및 교환 횟수 제한
- 순환 위임 방지
- 위임 가능한 대상 서비스 제한

RFC 8693은 특정 최대 위임 깊이를 규정하지 않는다. 서비스의 신뢰 모델과 요구사항에 따라 결정할 문제다.

---

## Scope Downscoping

**위임하는 과정에서 작업에 필요한 최소 권한만 남긴다.**

```text
User       : projects:read, projects:write, projects:delete
MCP Client : projects:read, projects:write
Agent      : projects:read
Tool       : get_project
```

Token Exchange가 자동으로 권한을 축소하는 것은 아니다. Authorization Server가 기존 위임 범위와 대상 서비스 정책을 평가해 권한 상승을 방지해야 한다.

---

## Tool 단위 인가

Tool 이름을 반드시 OAuth Scope로 사용할 필요는 없다.

| Tool             | 요구하는 Scope 예시 |
|------------------|---------------------|
| `get_project`    | `projects:read`     |
| `update_project` | `projects:write`    |
| `delete_project` | `projects:delete`   |

Scope 검증과 별개로 사용자·조직·대상 객체의 접근 권한을 확인한다. 민감한 작업은 실행 단계의 추가 승인도 고려한다.

---

## Audit Trail (감사 추적)

토큰 교환과 실제 Tool 실행의 로그를 연결하면 권한의 사용 경로를 추적할 수 있다.

- Subject ID, Actor ID, Client ID
- 요청 및 발급된 Scope, Resource / Audience
- 교환 및 실행 결과, 발생 시각
- Trace ID / Correlation ID

Access Token, Refresh Token, Private Key 등의 원문은 로그에 남기지 않는다. Token Exchange 자체가 전체 감사 추적을 자동 제공하는 것은 아니다.

---

## 사용자 인증·승인과 인가 요청 보호

Agent가 항상 사용자의 브라우저를 열어 인증을 요청할 수 있는 것은 아니다.

| 기술                       | 해결하는 문제                    |
|----------------------------|----------------------------------|
| Device Authorization Grant | 입력이 제한된 환경의 사용자 인가 |
| CIBA                       | 백채널을 통한 사용자 인증        |
| PAR                        | Authorization Request 보호       |

각 기술은 다른 문제를 해결한다. PAR 자체는 비동기 승인 방식이 아니다.

---

## Device Authorization Grant (RFC 8628)

CLI, TV 등 브라우저 또는 입력 기능이 제한된 환경에서 활용한다.

1. Client가 Device Authorization 요청
2. Authorization Server가 Device Code, User Code 발급
3. 사용자가 별도 브라우저에서 코드를 입력하고 인증·인가
4. Client가 Token Endpoint를 Polling
5. 인가 완료 시 토큰 발급

GitHub CLI의 Device Flow가 대표적인 예다.

---

## Device Authorization Grant: 응답 정보

| 파라미터                    | 역할                                    |
|-----------------------------|-----------------------------------------|
| `device_code`               | Client가 Token Endpoint에 제출하는 코드 |
| `user_code`                 | 사용자에게 표시하는 코드                |
| `verification_uri`          | 사용자 인증·인가 URL                    |
| `verification_uri_complete` | 코드 입력을 간소화하는 URL (선택)       |
| `expires_in`, `interval`    | 유효기간 및 Polling 간격                |

Polling 시 `authorization_pending`, `slow_down`, `access_denied`, `expired_token` 등을 적절히 처리해야 한다.

---

## CIBA (Client-Initiated Backchannel Authentication)

OpenID Connect의 확장 규격으로, Client가 사용자의 브라우저를 리다이렉트하지 않고 OpenID Provider에 인증을 요청하는 방식이다.

```text
Client -> OpenID Provider: Backchannel Authentication Request
Client <- OpenID Provider: auth_req_id
OpenID Provider -> User Device: 사용자 인증 요청
User Device -> OpenID Provider: 인증 및 승인
Client <- OpenID Provider: 인증 결과에 따른 Token
```

장기 실행 Agent가 사용자 인증을 요구하는 상황에 활용할 수 있다.

---

## CIBA: 결과 전달 방식

| Mode | 처리 방식                                        |
|------|--------------------------------------------------|
| Poll | Client가 Token Endpoint를 주기적으로 호출        |
| Ping | 인증 완료 알림 이후 Client가 Token Endpoint 호출 |
| Push | Provider가 Client의 등록된 Endpoint에 토큰 전달  |

CIBA로 사용자 인증을 완료하더라도 특정 Tool 실행에 대한 승인이 자동 보장되는 것은 아니다. 인증 결과와 해당 작업을 연결하는 별도의 인가 정책이 필요하다.

---

## CIBA: Binding Message

`binding_message`는 요청 기기와 인증 기기에 동일한 메시지를 표시하여 사용자가 동일한 인증 요청인지 확인하도록 돕는 파라미터다.

- 인증 요청 식별
- 짧은 거래 승인 코드 표시
- 요청 기기와 인증 기기 사이의 사용자 확인 지원

다만 `binding_message` 자체가 실제 Tool 실행 요청과의 암호학적 바인딩이나 실행 인가를 보장하는 것은 아니다.

참고: [OpenID Connect CIBA Core 1.0](https://openid.net/specs/openid-client-initiated-backchannel-authentication-core-1_0.html)

---

## PAR (Pushed Authorization Requests, RFC 9126)

인가 요청 파라미터를 브라우저에 노출하기 전에 Authorization Server에 직접 제출하는 방식이다.

```text
Client -> PAR Endpoint: Authorization Request
Client <- PAR Endpoint: request_uri, expires_in
Browser -> Authorization Endpoint: client_id, request_uri
User: 인증 및 인가
```

브라우저를 경유하는 요청 파라미터 노출을 줄이고, 인가 서버에서 사전 검증할 수 있다. 별도의 OAuth Grant Type은 아니다.

---

## DPoP (Demonstrating Proof of Possession, RFC 9449)

Bearer Token은 일반적으로 토큰을 소유한 사람이 사용할 수 있다. 탈취된 토큰은 만료 전까지 재사용될 위험이 있다.

DPoP는 토큰을 Client의 암호학적 키와 연결하는 Sender-Constrained Token 방식이다.

- Client는 자신의 Private Key를 보유
- 토큰 사용 시 해당 키로 서명한 Proof 제출
- Resource Server는 토큰과 Proof의 키 바인딩 검증

DPoP는 MCP 기본 인가 흐름의 필수 기능은 아니다.

---

## DPoP: 발급과 사용

```text
Client -> Authorization Server: Token Request + DPoP Proof
Client <- Authorization Server: DPoP-bound Access Token
Client -> Resource Server: Access Token + New DPoP Proof
Resource Server: Token, Proof, Key Binding 검증
```

```http
GET /api/projects HTTP/1.1
Host: api.example.com
Authorization: DPoP <ACCESS_TOKEN>
DPoP: <SIGNED_PROOF_JWT>
```

토큰의 `cnf.jkt` 또는 Introspection 정보로 공개키 Thumbprint를 확인할 수 있다.

---

## DPoP Proof의 주요 Claim

| Claim   | 의미                               |
|---------|------------------------------------|
| `jti`   | Proof 고유 식별자                  |
| `htm`   | HTTP Method                        |
| `htu`   | HTTP URI (Query, Fragment 제외)    |
| `iat`   | Proof 생성 시각                    |
| `ath`   | Access Token 해시 (리소스 호출 시) |
| `nonce` | 서버가 요구하는 경우 전달하는 값   |

Proof JWT Header에는 `typ: dpop+jwt`, 서명 알고리즘(`alg`), 공개키(`jwk`)가 포함된다.

---

## DPoP의 한계와 Replay Attack

Token과 Proof가 함께 탈취되어도 반드시 재사용에 성공하는 것은 아니다.

- Method, URI, 시간 범위, Token Hash 등을 검증
- `jti` 재사용 탐지 및 서버 Nonce 정책 등을 활용
- 동일 요청에 대한 Replay 위험은 구현에 따라 남을 수 있음
- Private Key 유출 또는 Client 장악 시 보호 효과 감소

DPoP는 요청 Body나 Query를 보호하는 범용 요청 서명 규격이 아니며 TLS를 대체하지 않는다.

---

## DPoP vs mTLS (RFC 8705)

| 구분      | DPoP                         | mTLS                         |
|-----------|------------------------------|------------------------------|
| 계층      | HTTP 애플리케이션            | TLS 전송                     |
| 소유 증명 | JWT Proof 서명               | Client 인증서 및 키          |
| 적용      | Public / Confidential Client | 관리형 서비스 통신 등에 적합 |
| 운영 고려 | Proof 검증, 키 관리          | 인증서 발급·갱신, TLS 구성   |

mTLS는 Client 인증과 인증서에 바인딩된 Access Token에 활용할 수 있다. 환경에 맞게 선택한다.

---

## OAuth 보안 기술 비교

| 기술              | 보호 대상 또는 목적              |
|-------------------|----------------------------------|
| `private_key_jwt` | Client 인증                      |
| PKCE              | Authorization Code               |
| PAR               | Authorization Request            |
| DPoP              | 발급된 토큰 사용 시 키 소유 증명 |
| mTLS              | TLS Client 인증 및 토큰 바인딩   |

서로 해결하는 문제가 다르므로 단순한 대체 관계로 생각해서는 안 된다.

---

## HITL (Human-in-the-Loop)

유효한 Access Token을 보유했다고 모든 작업을 자동으로 실행하도록 허용해야 하는 것은 아니다.

| 구분                    | 의미                       |
|-------------------------|----------------------------|
| OAuth Consent           | Client에게 접근 권한 위임  |
| Tool Execution Approval | 특정 작업의 실제 실행 승인 |

데이터 삭제, 결제, 권한 변경 등은 위험도에 따라 실행 직전 사용자 확인이 필요할 수 있다.

---

## Tool 실행 전 승인 방식

- Hook: 실행 전 정책 검증 및 필요 시 사용자 확인
- 비동기 승인: 실행 보류 후 승인 결과에 따라 재개
- Step-up Authentication: MFA 등 추가 인증 요구
- MCP Elicitation: MCP Client를 통해 사용자 확인이나 정보 요청

추가 인증을 마쳤다는 사실과 특정 작업의 실행 권한을 부여받았다는 사실은 구분해야 한다.

---

## MCP Elicitation

MCP Server가 MCP Client를 통해 사용자 인터랙션을 요청하는 기능이다.

- Form Mode: 구조화된 정보 및 확인 요청
- URL Mode: 외부 URL을 통한 민감한 입력 또는 외부 인가
- Client의 Elicitation Capability 지원 여부 확인 필요

Form Mode로 비밀번호, API Key, Access Token 등의 민감한 자격증명을 요청하면 안 된다. URL Mode도 MCP Client 자체의 MCP Server 접근 인가를 대신하지 않는다.

---

## 사용자 승인을 실제 작업과 연결하기

Elicitation은 사용자 인터랙션 기능이지 완전한 인가 정책이 아니다.

서버는 다음 항목을 실제 승인 결과와 연결해야 한다.

- 승인한 사용자와 실행 주체
- 대상 Tool, 리소스 및 실행 파라미터
- 승인 유효기간, 거절 및 취소 처리
- 승인 결과의 재사용 방지

URL Mode의 `accept`는 외부 인터랙션에 대한 동의이지 외부 작업 완료를 뜻하지 않는다. 서버가 완료 여부와 실행 권한을 별도로 확인해야 한다. 승인 내용을 토큰에 구조화해 담아야 한다면 RAR의
`authorization_details`를 활용할 수 있다.

---

## JIT Credentials (Just-in-Time Credentials)

**필요한 시점에 필요한 권한을 가진 자격증명만 발급한다.**

- 짧은 유효기간의 Access Token
- 최소 Scope 및 특정 Resource / Audience
- Agent 또는 Client별 자격증명 격리
- 작업 완료 후 만료 또는 회수 정책

Token Exchange를 활용하여 특정 Tool 실행에 필요한 단기 토큰을 요청하는 설계도 가능하다. 장기 자격증명의 필요성을 줄이고 탈취 시 피해 범위 (Blast Radius)를 제한할 수 있다.

---

## 토큰 만료와 권한 회수

짧은 수명의 JWT와 즉각적인 권한 회수는 서로 다른 문제다.

- 로컬에서 검증하는 JWT는 별도 회수 확인 없이 만료까지 수용될 수 있음
- Refresh Token을 폐기해도 기존 Access Token이 항상 즉시 무효화되는 것은 아님
- 즉시 회수가 필요하면 Introspection, Denylist, 실시간 권한 검증 등 고려
- Opaque Token도 검증 및 캐싱 정책에 따라 회수 반영 시점이 달라짐

참고: [RFC 7009 (Revocation)](https://www.rfc-editor.org/rfc/rfc7009), [RFC 7662 (Introspection)](https://www.rfc-editor.org/rfc/rfc7662)

---

## 결론: Agentic AI의 권한 설계 원칙

- **Delegation over Impersonation:** 사용자와 실제 실행 주체 구분
- **Least Privilege:** Scope, Audience, Tool 단위 최소 권한
- **Credential Isolation:** Agent와 서비스별 자격증명 및 신뢰 경계 분리
- **JIT & Revocation:** 단기 권한 발급과 회수 전략
- **Human-in-the-Loop:** 민감한 작업의 실행 승인
- **Auditability:** 권한 위임과 실제 작업의 추적

---

## 마치며

이번 발표를 듣기 전까지는 백엔드 개발자로서 OAuth를 서비스에 연동하는 것에 주로 관심이 있었다.

하지만 인증·인가 시스템 자체를 설계하고 구현하려면 생각보다 훨씬 다양한 기술 규격과 보안 요구사항을 고려해야 한다는 것을 알게 되었다.
OAuth도 단순히 로그인에 사용하는 기술이 아니라, 여러 주체 사이에서 권한을 전달하고 제한하는 수단으로 다시 바라보게 되었다.

Agent에게 중요한 것은 단순히 토큰을 발급받는 것이 아니다.

**누구의 권한으로, 누가, 어떤 리소스에, 어떤 권한으로, 어떤 작업을 수행할 수 있는가?**

---

## 참고 자료: OAuth 기초 및 보안

- [RFC 6749 — OAuth 2.0](https://www.rfc-editor.org/rfc/rfc6749)
- [RFC 9700 — OAuth 2.0 Security BCP](https://www.rfc-editor.org/rfc/rfc9700)
- [RFC 7521 — Assertion Framework](https://www.rfc-editor.org/rfc/rfc7521)
- [RFC 7523 — JWT Client Authentication](https://www.rfc-editor.org/rfc/rfc7523)
- [RFC 7636 — PKCE](https://www.rfc-editor.org/rfc/rfc7636)
- [RFC 8693 — OAuth 2.0 Token Exchange](https://www.rfc-editor.org/rfc/rfc8693)
- [RFC 8707 — Resource Indicators](https://www.rfc-editor.org/rfc/rfc8707)

---

## 참고 자료: OAuth 확장 및 토큰 관리

- [RFC 9396 — Rich Authorization Requests](https://www.rfc-editor.org/rfc/rfc9396)
- [RFC 7591 — Dynamic Client Registration](https://www.rfc-editor.org/rfc/rfc7591)
- [RFC 8628 — Device Authorization Grant](https://www.rfc-editor.org/rfc/rfc8628)
- [RFC 9126 — Pushed Authorization Requests](https://www.rfc-editor.org/rfc/rfc9126)
- [RFC 9449 — DPoP](https://www.rfc-editor.org/rfc/rfc9449)
- [RFC 8705 — OAuth 2.0 Mutual TLS](https://www.rfc-editor.org/rfc/rfc8705)
- [RFC 7009 — Token Revocation](https://www.rfc-editor.org/rfc/rfc7009)
- [RFC 7662 — Token Introspection](https://www.rfc-editor.org/rfc/rfc7662)

---

## 참고 자료: OpenID Connect 및 MCP

- [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html)
- [OpenID Connect CIBA Core 1.0](https://openid.net/specs/openid-client-initiated-backchannel-authentication-core-1_0.html)
- [MCP Authorization (2026-07-28)](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [MCP Client Registration (2026-07-28)](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration)
- [MCP Security Best Practices (2026-07-28)](https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices)
- [MCP Elicitation (2026-07-28)](https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation)
- [RFC 9728 — OAuth 2.0 Protected Resource Metadata](https://www.rfc-editor.org/rfc/rfc9728)

---

## 참고 자료: Spring Security

- [Spring Security Authorization Server](https://docs.spring.io/spring-security/reference/servlet/oauth2/authorization-server/index.html)
- [Core Model / Components](https://docs.spring.io/spring-security/reference/servlet/oauth2/authorization-server/core-model-components.html)
- [Protocol Endpoints](https://docs.spring.io/spring-security/reference/servlet/oauth2/authorization-server/protocol-endpoints.html)
