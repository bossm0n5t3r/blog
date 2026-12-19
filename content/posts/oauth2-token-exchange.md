+++
date = 2026-12-13T12:00:00+09:00
lastmod = 2026-12-19
title = "OAuth 2.0 Token Exchange (RFC 8693): 토큰 교환과 권한 위임"
description = "OAuth 2.0 Token Exchange (RFC 8693)가 필요한 이유와 동작 원리, Impersonation과 Delegation의 차이, 권한 축소 및 MCP 환경에서의 활용 방법을 살펴본다."
authors = ["Ji-Hoon Kim"]
tags = ["Security", "OAuth", "Token Exchange", "Authorization", "MCP"]
presentation = false
+++

## 개요

최근 MCP Server의 인증·인가 구조에 대해 고민하면서 한 가지 의문이 생겼다.

사용자가 Codex, Claude Desktop과 같은 MCP Client를 통해 MCP Server에 접근하고,
MCP Server가 다시 사용자를 대신하여 Backend API를 호출해야 한다면 어떤 Access Token을 사용해야 할까?

```mermaid
flowchart LR
    C[MCP Client] -->|Access Token| M[MCP Server]
    M -->|???| B[Backend API]
```

사용자가 전달한 Access Token을 그대로 Backend API에 전달해도 될까?
아니면 MCP Server가 자신의 자격 증명으로 새로운 Access Token을 발급받아야 할까?

일반적으로 OAuth를 연동할 때는 Authorization Code를 Access Token으로 교환하거나, Refresh Token을 이용하여 새로운 Access Token을 발급받는다.

그렇다면 이미 발급받은 Access Token을 기반으로 다른 서비스에서 사용할 새로운 Access Token을 발급받을 수는 없을까?

이러한 고민을 하면서 OAuth 2.0 Token Exchange (RFC 8693)를 알게 되었다.

이번 글에서는 다음과 같은 내용을 살펴보고자 한다.

- Token Exchange가 필요한 이유와 동작 원리
- Impersonation과 Delegation의 차이
- OBO (On-Behalf-Of)와 Token Exchange의 관계
- 권한 축소 및 토큰 수명 관리
- MCP 환경에서의 Token Exchange 활용 방법

## 기존 OAuth 2.0의 Grant Type

OAuth 2.0과 관련 확장 규격에서는 다양한 방식으로 Access Token을 발급받을 수 있다.

| Grant Type           | 토큰 발급의 근거                               | 관련 RFC                                                            |
|----------------------|------------------------------------------------|---------------------------------------------------------------------|
| Authorization Code   | 사용자의 인가를 통해 발급된 Authorization Code | [RFC 6749 §4.1](https://www.rfc-editor.org/rfc/rfc6749#section-4.1) |
| Client Credentials   | Client 자신의 자격 증명                        | [RFC 6749 §4.4](https://www.rfc-editor.org/rfc/rfc6749#section-4.4) |
| Refresh Token        | 기존 Refresh Token                             | [RFC 6749 §6](https://www.rfc-editor.org/rfc/rfc6749#section-6)     |
| Device Authorization | 사용자가 승인한 Device Code                    | [RFC 8628](https://www.rfc-editor.org/rfc/rfc8628)                  |
| Token Exchange       | 기존 Security Token                            | [RFC 8693](https://www.rfc-editor.org/rfc/rfc8693)                  |

Token Exchange는 RFC 8693에서 정의한 OAuth 2.0 확장 Grant Type이다.

## 용어 정리

Service A가 사용자를 대신해 Service B의 프로젝트 목록을 조회하는 상황을 예로 들어 용어를 정리해 보자.

| 용어                 | 의미                                                                | 예시               |
|----------------------|---------------------------------------------------------------------|--------------------|
| OAuth Client         | 토큰을 요청하고 API를 호출하는 애플리케이션                         | `Service A`        |
| Authorization Server | 요청을 검증하고 인가 정책에 따라 토큰을 발급하는 서버               | `auth.example.com` |
| Resource Server      | 토큰을 검증하고 보호된 리소스를 제공하는 서버                       | `Service B`        |
| Subject              | 토큰이 나타내는 주체                                                | `user-123`         |
| Actor                | 위임받은 권한으로 Subject를 대신해 행동하는 애플리케이션이나 사용자 | `Service A`        |

아래 표에서 Token A는 사용자가 Service A에 제시하는 토큰이고, Token B는 Service A가 Service B에 제시하는 토큰이다.

| 용어          | 의미                                                                | 예시                                  |
|---------------|---------------------------------------------------------------------|---------------------------------------|
| Access Token  | 보호된 API에 접근할 때 제시하는 토큰                                | `Token A`, `Token B`                  |
| Refresh Token | 새로운 Access Token을 발급받기 위해 인가 서버에 제시하는 토큰       | 이 예시에서는 사용하지 않음           |
| Subject Token | 교환 요청에서 Subject의 신원을 나타내는 토큰                        | 사용자가 Service A에 전달한 `Token A` |
| Actor Token   | 교환 요청에서 Actor의 신원을 나타내기 위해 선택적으로 제출하는 토큰 | Service A의 신원을 나타내는 토큰      |
| Issued Token  | 인가 서버가 교환 요청에 응답해 발급한 토큰                          | Service B 호출에 사용할 `Token B`     |
| Audience      | 토큰을 사용할 대상                                                  | `service-b`                           |
| Scope         | 토큰으로 수행할 수 있는 작업의 범위                                 | `projects:read`                       |

## Token Exchange가 필요한 이유

앞의 예시에서 사용자에게 Token A를 받은 Service A가 Service B를 호출하려고 한다.

```mermaid
flowchart LR
    U[User] -->|Access Token A| A[Service A]
    A -->|???| B[Service B]
```

Service A는 어떤 자격 증명으로 Service B를 호출해야 할까?

### 기존 Access Token 전달

가장 단순한 방법은 사용자가 전달한 Access Token을 그대로 다른 서비스에 전달하는 것이다.

```mermaid
flowchart LR
    U[User] -->|Token A| A[Service A]
    A -->|Token A| B[Service B]
```

구현은 단순하지만 다음과 같은 문제가 발생할 수 있다.

- Token A의 Audience가 Service B와 일치하지 않음
- Service B에 불필요한 권한까지 전달
- 실제 실행 주체를 구분하기 어려움
- 서비스 간 신뢰 경계가 불명확해짐
- 토큰 탈취 시 피해 범위 증가

특히 Service A만을 대상으로 발급된 Access Token이라면 Service B는 해당 토큰을 거부해야 한다.

사용자가 Service A에 접근할 권한을 가지고 있다는 사실이 Service B에도 접근할 수 있다는 의미는 아니기 때문이다.

물론 하나의 Access Token에 여러 Resource Server를 대상으로 하는 Audience가 포함될 수도 있다.

하지만 여러 서비스가 동일한 Access Token을 공유하게 되면 토큰이 노출되었을 때 영향을 받는 범위도 넓어질 수 있다.

### Client Credentials

또 다른 방법은 Service A가 자신의 자격 증명으로 새로운 Access Token을 발급받는 것이다.

```mermaid
sequenceDiagram
    participant U as User
    participant A as Service A
    participant Auth as Authorization Server
    participant B as Service B
    U ->> A: Access Token A
    A ->> Auth: Client Credentials Grant
    Auth -->> A: Access Token B
    A ->> B: Access Token B
    B -->> A: API Response
    A -->> U: Response
```

Client Credentials Grant를 사용하면 Service A 자체에 부여된 권한으로 Service B를 호출할 수 있다.

배치, 스케줄러, 서비스 자체의 백그라운드 작업처럼 사용자와 관계없는 작업에는 적절한 방식이다.

하지만 Service B에서도 사용자의 권한을 기반으로 접근을 제어해야 한다면 문제가 달라진다.

Client Credentials로 발급받은 토큰은 기본적으로 Client 자신의 권한을 나타내므로, 누구의 권한을 위임받아 행동하는지 표현하기 어렵다.

예를 들어 Service A는 모든 프로젝트를 조회할 수 있지만, 사용자는 자신이 속한 프로젝트만 조회할 수 있는 상황을 생각해 보자.

Service A가 자신의 권한으로 Service B를 호출한다면, 별도의 사용자 인가 검증이 없는 경우 사용자가 접근할 수 없는 프로젝트까지 조회하게 될 수 있다.

### Token Exchange

처음에는 사용자가 발급받은 토큰을 Access Token, 그 토큰을 교환해서 받은 토큰을 Issued Token이라고 하니 둘이 서로 다른 종류의 토큰인 줄 알았다.

**이미 Access Token이 있는데, Issued Token은 어디에 쓰는 걸까?**

알고 보니 이 예시에서는 **처음 받은 토큰도, 교환해서 받은 토큰도 둘 다 Access Token이다.**

처음 받은 토큰은 사용자가 Service A를 호출할 때 사용하고, 교환해서 받은 토큰은 Service A가 사용자를 대신해 Service B를 호출할 때 사용한다.

열쇠에 비유하면 Service A의 문을 여는 열쇠를 보여 주고, Service B의 문을 열 수 있는 열쇠를 따로 받는 셈이다.

물론 기존 열쇠를 가지고 있다는 이유만으로 다른 열쇠를 발급해 주는 것은 아니다.

두 서비스가 프로젝트 조회에 같은 Scope를 사용한다고 가정해 보자.

- 사용자가 전달한 Token A에는 `projects:read`와 `projects:write` 권한이 있다.
- 그런데 이 토큰의 Audience는 Service A뿐이다.
- Service B에서도 같은 이름의 Scope를 사용하더라도 Token A로는 Service B에 접근할 수 없다.

이때 Service A는 Token A를 근거로 Authorization Server에 Service B에서 사용할 토큰을 요청할 수 있다.

```mermaid
sequenceDiagram
    participant A as Service A
    participant Auth as Authorization Server
    participant B as Service B
    Note over A: 사용자에게 받은 Token A 보유<br/>aud = service-a

    alt Token A를 그대로 전달
        A ->> B: 프로젝트 목록 조회 (Token A)
        B -->> A: 요청 거부 (Audience 불일치)
    else 토큰 교환이 허용된 경우
        A ->> Auth: Token Exchange (Token A, 대상 = Service B)
        Note over Auth: Token A 검증 및 교환 정책 평가
        Auth -->> A: Token B 발급 (aud = service-b)
        A ->> B: 프로젝트 목록 조회 (Token B)
        B -->> A: 프로젝트 목록 반환
    end
```

#### Subject Token과 Issued Token은 무엇이 다를까?

이 예시에서 Token A는 교환 요청의 `subject_token`에 담아 보낸 **Subject Token**이고, Token B는 그 응답으로 받은 **Issued Token**이다.
두 토큰 모두 Access Token이지만, 사용 대상과 토큰 교환 과정에서 맡는 역할은 다르다.

두 토큰이 모두 JWT 형식이라면 주요 Claim은 다음과 같을 수 있다.

| Claim   | Subject Token (Token A)        | Issued Token (Token B) |
|---------|--------------------------------|------------------------|
| `sub`   | `user-123`                     | `user-123`             |
| `aud`   | `service-a`                    | `service-b`            |
| `scope` | `projects:read projects:write` | `projects:read`        |

두 토큰 모두 같은 사용자(`user-123`)의 권한을 나타낸다. 달라진 점은 **어느 서비스에서 어떤 작업을 할 수 있는가**이다.
Token B로는 Service B에서 프로젝트를 조회할 수 있지만 수정할 수는 없다.

교환할 때마다 Audience가 바뀌거나 Scope가 줄어드는 것은 아니며, 어떤 대상과 권한을 허용할지는 Authorization Server의 인가 정책에 따라 결정된다.

필요한 작업을 마칠 수 있도록 Token B의 유효기간을 5분으로 짧게 설정할 수도 있다.

다만 토큰을 새로 발급한다고 해서 기존 토큰보다 유효기간이 짧아야 하거나 서로 다른 키로 JWT에 서명해야 하는 것은 아니다.

Service B는 요청을 받으면 Token B가 자신을 대상으로 발급된 유효한 토큰인지, 프로젝트를 조회할 권한이 있는지 확인한다.

위 예시에서는 토큰이 교환을 통해 발급되었는지 따로 확인할 필요가 없다.

#### 교환한 토큰을 다시 교환할 수 있을까?

RFC 8693은 Subject Token과 Issued Token을 구분하는 별도의 JWT Claim을 정의하지 않는다. 토큰의 역할은 교환할 때마다 달라질 수 있다.

가령 Service B가 다른 서비스를 호출하기 위해 Token B를 다시 교환 요청에 제출하면, 이번에는 같은 Token B가 Subject Token이 된다.

```mermaid
flowchart LR
    A[Token A] -->|Token Exchange| B[Token B]
    B -->|Token Exchange| C[Token C]
```

| 토큰    | 첫 번째 교환  | 두 번째 교환  |
|---------|---------------|---------------|
| Token A | Subject Token | -             |
| Token B | Issued Token  | Subject Token |
| Token C | -             | Issued Token  |

물론 이러한 연속적인 토큰 교환 역시 Authorization Server의 정책에서 허용해야 가능하다.

### 세 가지 방식 비교

| 구분             | 기존 토큰 전달   | Client Credentials | Token Exchange        |
|------------------|------------------|--------------------|-----------------------|
| 토큰             | 기존 토큰        | 새로운 토큰        | 새로운 토큰           |
| 권한의 근거      | 기존 토큰        | Client 자체 권한   | 기존 토큰과 교환 정책 |
| Audience 변경    | 불가             | 가능               | 가능                  |
| 사용자 위임 표현 | 기존 토큰에 의존 | 기본적으로 없음    | 가능                  |
| 권한 축소        | 토큰 자체는 불변 | 정책에 따라 가능   | 정책에 따라 가능      |

모든 서비스 간 호출에 Token Exchange가 필요한 것은 아니다.

서비스가 자신의 권한으로 동작하는지, 사용자의 권한을 위임받아 동작하는지에 따라 적절한 방식을 선택해야 한다.

## OAuth 2.0 Token Exchange (RFC 8693)

[RFC 8693](https://www.rfc-editor.org/rfc/rfc8693)은 2020년 1월에 발행된 OAuth 2.0 확장 규격으로, 기존 Security Token을 기반으로 새로운
Security Token을 요청하고 발급받는 프로토콜을 정의한다.

이 과정에서 Authorization Server는 STS (Security Token Service)의 역할을 수행한다.

STS는 기존 보안 토큰을 검증하고, 신뢰 관계와 인가 정책을 평가하여 새로운 보안 토큰을 발급하는 시스템이다.

Token Exchange는 반드시 Access Token을 Access Token으로 교환하는 것에 한정되지 않는다.

구현체가 지원하는 범위에 따라 JWT, ID Token, SAML Assertion 등 다양한 유형의 보안 토큰을 교환할 수 있다.

### 요청 파라미터

Token Exchange는 기존 OAuth Token Endpoint에 새로운 Grant Type을 전달하는 방식으로 동작한다.

```text
urn:ietf:params:oauth:grant-type:token-exchange
```

[RFC 8693 §2.1](https://www.rfc-editor.org/rfc/rfc8693#section-2.1)에서 정의한 주요 요청 파라미터는 다음과 같다.

| 파라미터               | 필수 여부   | 설명                        |
|------------------------|-------------|-----------------------------|
| `grant_type`           | 필수        | Token Exchange Grant Type   |
| `subject_token`        | 필수        | 교환의 기반이 되는 토큰     |
| `subject_token_type`   | 필수        | Subject Token의 유형        |
| `actor_token`          | 선택        | 대신 행동할 주체의 토큰     |
| `actor_token_type`     | 조건부 필수 | Actor Token의 유형          |
| `resource`             | 선택        | 대상 리소스의 URI           |
| `audience`             | 선택        | 대상 서비스의 논리적 식별자 |
| `scope`                | 선택        | 요청하는 권한 범위          |
| `requested_token_type` | 선택        | 발급받고자 하는 토큰의 유형 |

`actor_token_type`은 `actor_token`을 제공한 경우 반드시 포함해야 하며, Actor Token이 없다면 포함해서는 안 된다.

### Token Type Identifier

그렇다면 Authorization Server는 전달받은 토큰이 어떤 유형의 토큰인지 어떻게 알 수 있을까?

[RFC 8693 §3](https://www.rfc-editor.org/rfc/rfc8693#section-3)에서는 다음과 같은 Token Type Identifier를 정의한다.

| 유형          | Token Type Identifier                            |
|---------------|--------------------------------------------------|
| Access Token  | `urn:ietf:params:oauth:token-type:access_token`  |
| Refresh Token | `urn:ietf:params:oauth:token-type:refresh_token` |
| ID Token      | `urn:ietf:params:oauth:token-type:id_token`      |
| JWT           | `urn:ietf:params:oauth:token-type:jwt`           |
| SAML 1.1      | `urn:ietf:params:oauth:token-type:saml1`         |
| SAML 2.0      | `urn:ietf:params:oauth:token-type:saml2`         |

여기서 JWT와 Access Token이 별도로 정의되어 있다는 점이 흥미로웠다.

JWT는 토큰을 표현하는 형식이고, Access Token은 토큰의 용도를 나타낸다.

따라서 JWT 형식으로 발급된 OAuth Access Token이라도 Access Token으로서 교환하는 경우에는 `access_token` 유형을 사용할 수 있다.

실제로 어떤 유형을 지원하고 허용할지는 Authorization Server의 구현과 정책에 따라 달라진다.

### Subject, Actor, Client

앞의 예시에서는 Service A가 사용자를 대신해 행동하면서 직접 토큰 교환도 요청했다.
그렇다면 Actor와 OAuth Client는 항상 같을까?

예를 들어 `project-agent`가 `user-123`을 대신해 작업하고, `mcp-server`가 토큰 교환을 요청한다면 세 주체는 다음과 같이 구분된다.

| 역할    | 주체            | 교환 요청에서 신원을 확인하는 수단 |
|---------|-----------------|------------------------------------|
| Subject | `user-123`      | `subject_token`                    |
| Actor   | `project-agent` | `actor_token`                      |
| Client  | `mcp-server`    | Client 인증 정보                   |

이때 Actor Token은 Client 인증 정보를 대신하지 않는다.
Authorization Server는 `mcp-server`가 `project-agent`를 Actor로 지정해 토큰을 요청할 권한이 있는지도 확인해야 한다.

### resource와 audience의 차이

처음 요청 파라미터를 살펴보면서 `resource`와 `audience`가 어떤 차이가 있는지 궁금했다.

둘 다 Issued Token의 사용 대상을 지정하기 위한 파라미터다.

| 구분 | resource                           | audience                           |
|------|------------------------------------|------------------------------------|
| 의미 | 대상 리소스의 위치 또는 식별자     | 대상 서비스의 논리적 식별자        |
| 형식 | 절대 URI                           | 인가 서버와 Client가 합의한 식별자 |
| 예시 | `https://api.example.com/projects` | `service-b`                        |

`resource`에는 Fragment를 포함할 수 없다. 두 파라미터 모두 여러 번 지정할 수 있으며 함께 사용할 수도 있다.

다만 너무 많은 리소스와 Scope를 한 번에 요청하면 의도한 것보다 넓은 권한을 가진 토큰이 발급될 수 있으므로 필요한 대상과 권한만 요청하는 것이 좋다.

또한 요청의 `resource` 값과 발급된 JWT의 `aud` Claim이 반드시 문자열 수준에서 동일해야 하는 것은 아니다.

Authorization Server가 해당 리소스를 어떤 Audience로 매핑하는지는 적용되는 규격과 정책에 따라 달라질 수 있다.

### 요청 예시

Service A가 사용자의 Access Token을 기반으로 Service B의 프로젝트 API에 접근하기 위한 새로운 Access Token을 요청한다고 가정해 보자.

```bash
curl --request POST \
  --url https://auth.example.com/oauth2/token \
  --user "$CLIENT_ID:$CLIENT_SECRET" \
  --data-urlencode \
    "grant_type=urn:ietf:params:oauth:grant-type:token-exchange" \
  --data-urlencode \
    "subject_token=$SUBJECT_TOKEN" \
  --data-urlencode \
    "subject_token_type=urn:ietf:params:oauth:token-type:access_token" \
  --data-urlencode \
    "resource=https://api.example.com/projects" \
  --data-urlencode \
    "scope=projects:read" \
  --data-urlencode \
    "requested_token_type=urn:ietf:params:oauth:token-type:access_token"
```

위 예시에서는 Client 인증 방식으로 `client_secret_basic`을 사용했다.

실제 환경에서는 `private_key_jwt`, `mTLS` 등의 Client 인증 방식도 고려할 수 있다.

### 응답 예시

Authorization Server가 교환 요청을 허용하면 다음과 같은 응답을 받을 수 있다.

```json
{
  "access_token": "<ISSUED_ACCESS_TOKEN>",
  "issued_token_type": "urn:ietf:params:oauth:token-type:access_token",
  "token_type": "Bearer",
  "expires_in": 300,
  "scope": "projects:read"
}
```

[RFC 8693 §2.2.1](https://www.rfc-editor.org/rfc/rfc8693#section-2.2.1)에 따르면 `access_token` 필드에 Issued Token이 담긴다.

필드 이름은 `access_token`이지만 Issued Token이 항상 OAuth Access Token인 것은 아니다.

| 파라미터            | 의미                                      |
|---------------------|-------------------------------------------|
| `access_token`      | 교환을 통해 발급된 토큰                   |
| `issued_token_type` | 어떤 종류의 보안 토큰을 발급했는가?       |
| `token_type`        | 발급된 토큰을 어떻게 사용하는가?          |
| `expires_in`        | 발급된 토큰의 유효기간(초)                |
| `scope`             | 실제로 부여된 권한 범위                   |
| `refresh_token`     | 필요한 경우 추가로 발급되는 Refresh Token |

위 예시에서는 Access Token을 발급했으며, 이 토큰을 Bearer 방식으로 사용한다.

발급받은 토큰은 다음과 같이 사용할 수 있다.

```bash
curl --request GET \
  --url https://api.example.com/projects \
  --header "Authorization: Bearer $ISSUED_ACCESS_TOKEN"
```

위 예시의 유효기간인 300초는 설명을 위한 설정값이며 RFC에서 정한 기본값은 아니다.

### 오류 응답

[RFC 8693 §2.2.2](https://www.rfc-editor.org/rfc/rfc8693#section-2.2.2)에서는 토큰 교환 과정에서 발생할 수 있는 오류를 정의한다.

| 오류              | 설명                                                                                               |
|-------------------|----------------------------------------------------------------------------------------------------|
| `invalid_request` | 요청이 유효하지 않거나 입력 토큰이 유효하지 않은 경우, 또는 정책상 입력 토큰을 허용할 수 없는 경우 |
| `invalid_target`  | 요청한 대상 리소스에 대한 토큰을 발급할 수 없는 경우                                               |

요청한 대상 서비스에 대한 토큰을 발급할 수 없다면 `invalid_target` 오류를 반환하는 것이 권장된다.

```json
{
  "error": "invalid_target",
  "error_description": "The requested target is not allowed."
}
```

이 밖에도 Client 인증 실패 등 일반적인 OAuth Token Endpoint의 오류가 발생할 수 있다.

단순히 유효한 Access Token을 가지고 있다는 이유만으로 토큰 교환을 허용해서는 안 된다.

## Impersonation과 Delegation

[RFC 8693 §1.1](https://www.rfc-editor.org/rfc/rfc8693#section-1.1)에서는 토큰 교환에 활용되는 두 가지 인가 의미를 설명한다.

- Impersonation (사칭)
- Delegation (위임)

두 개념의 가장 큰 차이는 **권한을 위임받아 행동하는 주체의 신원을 구분할 수 있는가**에 있다.

[RFC 8693 Appendix A](https://www.rfc-editor.org/rfc/rfc8693#appendix-A)에서는 `subject_token`과 `actor_token`의 제공 여부에 따른 토큰
교환 예시를 설명한다.

| 요청에 포함된 토큰              | 의미                        |
|---------------------------------|-----------------------------|
| `subject_token`                 | Impersonation 예시          |
| `subject_token` + `actor_token` | Delegation을 표현할 수 있음 |

두 토큰을 모두 제공하더라도 실제 위임 허용 여부와 발급되는 토큰의 구성은 Authorization Server의 정책에 따라 결정된다.

이하 JWT 예시에서는 설명에 필요한 Claim만 표시하며, `iss`, `exp`, `iat` 등 다른 Claim은 생략한다.

### Impersonation

Impersonation은 다른 주체인 것처럼 행동하는 방식이다.

앞서 살펴본 요청 예시에서는 `subject_token`만 제공하고 `actor_token`은 제공하지 않았다.

RFC 8693 Appendix A에서 설명하는 Impersonation 예시와 같은 형태다.

```mermaid
flowchart LR
    U[User] -->|Token A| A[Service A]
    A -->|Token Exchange| Auth[Authorization Server]
    Auth -->|Token B| A
    A -->|sub = user-123| B[Service B]
```

예를 들어 Service A가 사용자의 권한을 기반으로 토큰을 교환한 결과가 다음과 같다고 가정해 보자.

```json
{
  "sub": "user-123",
  "aud": "service-b",
  "scope": "projects:read"
}
```

Resource Server는 해당 토큰을 통해 `user-123`의 권한으로 요청이 이루어졌음을 확인할 수 있다.

하지만 실제로 요청을 수행한 주체가 Service A라는 사실이 토큰에 별도로 표현되지 않는다면, 해당 토큰만으로는 실제 실행 주체를 구분하기 어렵다.

Impersonation은 사칭이라는 단어 때문에 다소 부정적으로 느껴질 수 있다.

하지만 반드시 악의적인 행위를 의미하는 것은 아니다.

특정 권한 범위와 시간 내에서 다른 주체의 신원으로 행동하도록 허용하는 정당한 인가 방식이 될 수도 있다.

### Delegation

Delegation은 다른 주체를 대신하여 행동하되 자신의 신원을 유지하는 방식이다.

Service A가 사용자를 대신하여 행동한다는 사실을 명시적으로 표현하고 싶다면 다음과 같이 Actor Token을 함께 제출할 수 있다.

```bash
curl --request POST \
  --url https://auth.example.com/oauth2/token \
  --user "$CLIENT_ID:$CLIENT_SECRET" \
  --data-urlencode \
    "grant_type=urn:ietf:params:oauth:grant-type:token-exchange" \
  --data-urlencode \
    "subject_token=$SUBJECT_TOKEN" \
  --data-urlencode \
    "subject_token_type=urn:ietf:params:oauth:token-type:access_token" \
  --data-urlencode \
    "actor_token=$ACTOR_TOKEN" \
  --data-urlencode \
    "actor_token_type=urn:ietf:params:oauth:token-type:access_token" \
  --data-urlencode \
    "resource=https://api.example.com/projects" \
  --data-urlencode \
    "scope=projects:read" \
  --data-urlencode \
    "requested_token_type=urn:ietf:params:oauth:token-type:access_token"
```

Authorization Server는 Subject Token과 Actor Token을 검증하고, 해당 Actor가 Subject를 대신하여 행동할 수 있는지 확인한다.

위임이 허용된다면 두 주체의 정보를 모두 포함하는 Composite Token을 발급할 수 있다.

```mermaid
flowchart LR
    U[User] -->|Subject Token| A[Service A]
    A -->|Subject Token + Actor Token| Auth[Authorization Server]
    Auth -->|Composite Token| A
    A -->|sub = user-123<br/>act.sub = service-a| B[Service B]
```

JWT에서는 RFC 8693이 정의한 `act` Claim을 통해 이러한 위임 관계를 표현할 수 있다.

```json
{
  "sub": "user-123",
  "aud": "service-b",
  "scope": "projects:read",
  "act": {
    "sub": "service-a"
  }
}
```

위 토큰은 다음과 같은 의미를 가진다.

- 권한의 원래 주체: `user-123`
- 실제 실행 주체: `service-a`
- 대상 서비스: `service-b`
- 허용된 권한: `projects:read`

Agentic AI 환경에서는 사용자와 Agent의 신원을 구분하고 책임을 추적할 필요가 있으므로 Delegation을 우선 고려할 수 있다.

### Impersonation과 Delegation 비교

| 구분         | Impersonation                         | Delegation                                     |
|--------------|---------------------------------------|------------------------------------------------|
| 동작 방식    | 다른 주체의 신원으로 행동             | 자신의 신원을 유지하며 다른 주체를 대신해 행동 |
| Subject 표현 | 가능                                  | 가능                                           |
| Actor 표현   | 인가 문맥에서 Subject와 구분되지 않음 | 명시적으로 구분 가능                           |
| JWT 예시     | `sub`                                 | `sub`, `act`                                   |
| 감사 추적    | 별도의 정보가 필요할 수 있음          | 위임 관계를 토큰에 표현 가능                   |

### act와 may_act

RFC 8693에서는 위임 관계를 표현하기 위한 JWT Claim을 정의한다.

| Claim     | 의미                                            | 관련 RFC                                                                |
|-----------|-------------------------------------------------|-------------------------------------------------------------------------|
| `sub`     | 토큰이 나타내는 주체                            | [RFC 7519 §4.1.2](https://www.rfc-editor.org/rfc/rfc7519#section-4.1.2) |
| `act`     | 현재 위임받아 행동하는 주체                     | [RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693#section-4.1)     |
| `may_act` | Subject를 대신하여 행동할 수 있도록 허용된 주체 | [RFC 8693 §4.4](https://www.rfc-editor.org/rfc/rfc8693#section-4.4)     |

`act`가 현재 누가 행동하고 있는지를 나타낸다면, `may_act`는 누가 대신 행동할 수 있는지를 나타낸다.

예를 들어 다음과 같은 Subject Token이 있을 수 있다.

```json
{
  "sub": "user-123",
  "may_act": {
    "sub": "project-agent"
  }
}
```

위 토큰은 `project-agent`가 `user-123`을 대신하여 행동할 수 있다는 정보를 포함하고 있다.

Authorization Server는 해당 Claim을 위임 정책 판단에 활용할 수 있다.

위임을 허용한 결과로 다음과 같은 토큰을 발급할 수 있다.

```json
{
  "sub": "user-123",
  "act": {
    "sub": "project-agent"
  }
}
```

다만 `may_act`가 존재하거나 Actor Token을 제출했다는 사실만으로 위임이 자동으로 허용되는 것은 아니다.

Authorization Server는 신뢰할 수 있는 Issuer가 발급한 토큰인지 확인하고, 해당 Actor에게 실제로 위임받을 권한이 있는지 검증해야 한다.

### Delegation Chain

여러 서비스 또는 Agent를 거쳐 권한이 위임되는 경우도 생각해 볼 수 있다.

```mermaid
flowchart LR
    U[User] --> A[Agent A] --> B[Agent B] --> R[Resource Server]
```

RFC 8693에서는 중첩된 `act` Claim을 통해 위임 이력을 표현할 수 있다.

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

가장 바깥쪽 `act`는 현재 Actor를 나타내고, 내부에 중첩된 `act`는 이전 Actor의 이력을 나타낸다.

| Claim         | 의미                      |
|---------------|---------------------------|
| `sub`         | 원래 권한의 주체인 사용자 |
| `act.sub`     | 현재 행동하는 Agent B     |
| `act.act.sub` | 이전에 행동했던 Agent A   |

여기서 중요한 점은 이전 Actor의 권한을 현재 Actor의 권한으로 간주해서는 안 된다는 것이다.

[RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693#section-4.1)에 따르면 토큰을 사용하는 서비스는 접근 제어 시 최상위 Claim과 현재 Actor만 고려해야
한다.

이전 Actor는 정보 제공 및 감사 추적을 위한 이력이다.

또한 RFC 8693은 위임 체인의 최대 깊이를 별도로 제한하지 않는다.

필요한 경우 Authorization Server에서 다음과 같은 정책을 구현해야 한다.

- 최대 위임 깊이 제한
- 토큰 교환 횟수 제한
- 순환 위임 방지
- 위임 가능한 Actor 제한
- 위임 단계별 권한 축소

## OBO (On-Behalf-Of)와 Token Exchange

Token Exchange를 공부하다 보면 OBO (On-Behalf-Of)라는 용어도 자주 접하게 된다.

OBO는 기존 사용자 권한을 기반으로 중간 서비스가 사용자를 대신하여 다른 서비스를 호출하는 패턴이다.

```mermaid
sequenceDiagram
    participant U as User
    participant A as Backend A
    participant Auth as Authorization Server
    participant B as Backend B
    U ->> A: Access Token A
    A ->> Auth: 사용자 대신 Backend B에 접근할 토큰 요청
    Auth -->> A: Access Token B
    A ->> B: Access Token B
    B -->> A: API Response
    A -->> U: Response
```

OAuth 2.0 Token Exchange는 이러한 OBO 패턴을 구현하는 방법 중 하나다.

다만 OBO와 Token Exchange가 완전히 동일한 개념은 아니다.

예를 들어 [Microsoft Entra ID의 OBO Flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-on-behalf-of-flow)는 RFC 8693의 Token Exchange Grant와 다른 요청 형식을 사용한다.

```text
grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer
requested_token_use=on_behalf_of
```

반면 RFC 8693에서는 다음 Grant Type을 사용한다.

```text
grant_type=urn:ietf:params:oauth:grant-type:token-exchange
```

| 구분               | RFC 8693 Token Exchange | Microsoft Entra ID OBO |
|--------------------|-------------------------|------------------------|
| Grant Type         | `token-exchange`        | `jwt-bearer`           |
| 입력 토큰 파라미터 | `subject_token`         | `assertion`            |
| 위임 관련 파라미터 | `actor_token` 등        | `requested_token_use`  |
| 규격               | IETF 표준               | Microsoft의 OBO 구현   |

OBO는 다른 주체를 대신하여 행동하는 아키텍처 패턴이고, RFC 8693은 새로운 보안 토큰을 요청하고 발급받기 위한 표준 프로토콜이라고 구분할 수 있다.

## Downscoping (권한 축소)

Token Exchange를 활용하는 중요한 이유 중 하나는 위임 단계마다 필요한 권한만 부여할 수 있다는 점이다.

예를 들어 사용자가 다음과 같은 권한을 가지고 있다고 가정해 보자.

```mermaid
flowchart LR
    U["User<br/>projects:read<br/>projects:write<br/>projects:delete"]
    A["Service A<br/>projects:read<br/>projects:write"]
    B["Service B<br/>projects:read"]
    U --> A --> B
```

Service B에서 프로젝트를 조회하는 작업만 수행한다면 `projects:write`나 `projects:delete`까지 위임할 필요는 없다.

이처럼 필요한 권한만 남기는 것을 Downscoping이라고 한다.

동일한 Scope 체계를 사용하는 서비스라면 다음과 같은 권한 축소 정책을 고려할 수 있다.

```text
Issued Scope
  = Requested Scope
  ∩ Delegated Scope
  ∩ Client Allowed Scope
  ∩ Resource Allowed Scope
  ∩ Subject Current Permissions
```

각 항목의 의미는 다음과 같다.

| 항목                        | 의미                              |
|-----------------------------|-----------------------------------|
| Requested Scope             | Client가 요청한 권한              |
| Delegated Scope             | 위임이 허용된 권한                |
| Client Allowed Scope        | 해당 Client가 사용할 수 있는 권한 |
| Resource Allowed Scope      | 대상 리소스에서 허용하는 권한     |
| Subject Current Permissions | Subject가 현재 보유한 권한        |

위 수식은 RFC에서 정의한 공식이 아니라 최소 권한 원칙을 적용하기 위한 설계 예시다.

Actor가 별도로 존재한다면 해당 Actor에게 허용된 권한도 함께 고려할 수 있다.

### 서비스마다 Scope가 다르다면?

앞선 예시에서는 모든 서비스가 동일한 Scope 체계를 사용한다고 가정했다.

하지만 실제로는 서비스마다 서로 다른 Scope를 사용할 수도 있다.

| MCP Server Scope        | Backend API Scope |
|-------------------------|-------------------|
| `tools:projects:get`    | `projects:read`   |
| `tools:projects:update` | `projects:write`  |
| `tools:projects:delete` | `projects:delete` |

이 경우 단순히 Scope 문자열의 교집합을 구하는 것만으로는 권한을 결정할 수 없다.

각 서비스의 권한이 어떤 의미를 가지는지 정의하고, 이를 기반으로 별도의 권한 매핑 정책을 구성해야 한다.

또한 동일한 이름의 Scope를 사용하더라도 서로 다른 리소스에서 동일한 권한을 의미한다는 보장은 없다.

중요한 것은 **Token Exchange 자체가 권한 축소를 자동으로 보장하지 않는다는 점**이다.

Issued Token에 어떤 권한을 부여할지는 Authorization Server의 인가 정책에 따라 결정된다.

## Token Exchange 구현 시 고려사항

Token Exchange에서 가장 중요한 부분은 토큰을 발급하는 행위 자체보다 어떤 교환 요청을 허용할 것인지 결정하는 과정이라고 생각한다.

### 교환 요청 검증

Authorization Server는 크게 두 가지 질문에 답할 수 있어야 한다.

1. 누가 요청하는가? (Authentication)
2. 해당 요청을 허용해도 되는가? (Authorization)

이를 위해 다음과 같은 항목을 검증해야 한다.

- 요청 Client의 신원과 Token Exchange Grant 사용 권한
- Subject Token과 Actor Token의 유효성
- 입력 토큰의 Issuer와 Audience에 대한 신뢰 관계
- Subject와 Actor 사이의 위임 관계
- 입력 토큰과 요청 Client 사이의 신뢰 관계
- 대상 Resource 및 Audience의 허용 여부
- 요청 Scope가 허용된 위임 범위에 속하는지 여부
- 의도하지 않은 권한 상승 발생 여부

```mermaid
flowchart TD
    R[Token Exchange 요청] --> C{Client 검증}
    C -->|성공| S{입력 토큰 검증}
    S -->|성공| D{위임 및 교환 정책 검증}
    D -->|성공| T{대상 리소스 검증}
    T -->|성공| P{권한 범위 결정}
    P -->|허용| I[Issued Token 발급]
    C -->|실패| E[요청 거부]
    S -->|실패| E
    D -->|실패| E
    T -->|실패| E
    P -->|거부| E
```

위 다이어그램은 검증 과정을 단순화한 예시이며, 실제 검증 순서와 세부 정책은 구현체에 따라 달라질 수 있다.

**유효한 토큰을 가지고 있다는 사실과 해당 토큰을 교환할 권한을 가지고 있다는 사실은 서로 다르다.**

### 토큰 수명과 권한 회수

Token Exchange라는 이름만 보면 기존 토큰을 새로운 토큰으로 바꾸는 과정에서 기존 토큰이 사라진다고 생각할 수도 있다.

[RFC 8693 §2.1](https://www.rfc-editor.org/rfc/rfc8693#section-2.1)에 따르면 일반적으로 교환 후에도 Subject Token과 Actor Token은 유효하다.
Issued Token은 별도의 유효기간을 가질 수 있으며, 입력 토큰을 회수해도 Issued Token이 즉시 회수된다는 보장은 없다.

예를 들어 Subject Token의 남은 유효기간이 10분이고, Issued Token의 유효기간이 30분이라면 다음과 같은 상황이 발생할 수 있다.

```mermaid
gantt
    title 토큰별 유효기간 예시
    dateFormat HH:mm
    axisFormat %H:%M

    section Subject Token
        Token A: a, 10:00, 10m

    section Issued Token
        Token B: b, 10:00, 30m
```

Token A가 만료된 이후에도 Token B는 20분 동안 더 유효할 수 있다.

이러한 상황을 방지하고 싶다면 위임된 토큰에 짧은 유효기간을 적용하거나, 입력 토큰의 남은 유효기간을 초과하지 않도록 제한하는 정책을 고려할 수 있다.

```text
Issued Token TTL
  = min(
      Subject Token Remaining TTL,
      Policy TTL
    )
```

Actor Token이 존재한다면 해당 토큰의 남은 유효기간도 함께 고려할 수 있다.

```text
Issued Token TTL
  = min(
      Subject Token Remaining TTL,
      Actor Token Remaining TTL,
      Policy TTL
    )
```

이 역시 RFC에서 강제하는 요구사항이 아닌 보수적인 토큰 수명 정책의 예시다.

하지만 유효기간을 제한하는 것만으로 즉각적인 권한 회수를 보장할 수는 없다.

즉각적인 권한 회수가 필요하다면 다음과 같은 전략을 함께 고려해야 한다.

- [Token Revocation (RFC 7009)](https://www.rfc-editor.org/rfc/rfc7009)
- [Token Introspection (RFC 7662)](https://www.rfc-editor.org/rfc/rfc7662)
- 토큰 간 발급 관계 추적 및 연쇄 회수
- Denylist 관리
- 실시간 인가 검증

특히 JWT의 서명과 만료 시점만 로컬에서 검증하는 구조라면 토큰 발급 이후 발생한 권한 변경을 즉시 확인하기 어렵다.

### 감사 추적 (Audit Trail)

사용자를 대신하여 여러 서비스가 동작하는 환경에서는 권한의 사용 경로를 추적할 수 있어야 한다.

예를 들어 토큰 교환 과정에서 다음과 같은 정보를 기록할 수 있다.

```json
{
  "event": "TOKEN_EXCHANGE",
  "subject_id": "user-123",
  "actor_id": "project-agent",
  "client_id": "mcp-server",
  "audience": "project-api",
  "granted_scope": [
    "projects:read"
  ],
  "result": "SUCCESS",
  "trace_id": "trace-001"
}
```

토큰 교환 이력과 실제 API 및 Tool 실행 이력을 연결하면 누구의 권한으로 누가 어떤 작업을 수행했는지 추적할 수 있다.

단, Access Token, Refresh Token, Client Secret, Private Key 등의 원문은 로그에 기록하지 않아야 한다.

사용자 식별자와 같은 정보도 필요한 범위에서만 수집하고 적절한 접근 권한과 보관 정책을 적용해야 한다.

## MCP 환경에서의 활용

처음 질문으로 돌아가 보자. MCP Server는 사용자를 대신해 Backend API를 호출할 때 어떤 Access Token을 사용해야 할까?

이 글에서 다루는 MCP 인가 예시는 HTTP 기반의 원격 MCP Server를 대상으로 하며, MCP 2026-07-28 명세를 기준으로 한다.

이후 MCP 예시에서는 Access Token을 사용 대상에 따라 다음과 같이 구분한다.

| 토큰    | 사용 대상   | 보관 및 재발급 담당 |
|---------|-------------|---------------------|
| Token A | 기존 서비스 | MCP Client          |
| Token B | MCP Server  | MCP Client          |
| Token C | Backend API | MCP Server          |

### Token Passthrough

MCP Server가 MCP Client로부터 전달받은 Access Token을 그대로 Backend API에 전달하면 어떻게 될까?

```mermaid
flowchart LR
    C[MCP Client] -->|Access Token| M[MCP Server]
    M -->|같은 Access Token| B[Backend API]
```

[MCP Security Best Practices](https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices)에서는
MCP Server가 자신을 대상으로 발급되었는지 검증하지 않은 토큰을 받아 외부 API에 그대로 전달하는 Token Passthrough를 명시적으로 금지하고 있다.

이러한 방식에는 다음과 같은 문제가 발생할 수 있다.

- Audience 검증 실패
- 서비스별 보안 정책 우회
- 사용자 및 호출 주체에 대한 감사 추적의 어려움
- 서비스 간 신뢰 경계 위반
- Confused Deputy 문제 발생 가능성

MCP Server는 자신을 대상으로 발급된 유효한 토큰만 수용해야 하며, Backend API에 접근하기 위한 자격 증명은 별도로 확보해야 한다.

Token Exchange는 이러한 구조를 구현하기 위한 방법 중 하나다.

**MCP 자체가 RFC 8693 기반의 Token Exchange를 필수적으로 요구하는 것은 아니다.**

### Client 주도 Token Exchange

사용자가 기존 서비스에 로그인하여 MCP Client가 이미 Access Token을 보유하고 있는 상황을 가정해 보자.

MCP Client는 MCP Server에 연결하는 과정에서 PRM (Protected Resource Metadata)을 통해 Authorization Server를 발견할 수 있다.

이후 기존 Access Token을 기반으로 MCP Server에 접근하기 위한 새로운 Access Token을 요청할 수 있다.

```mermaid
sequenceDiagram
    autonumber
    participant C as MCP Client
    participant M as MCP Server
    participant A as Authorization Server
    Note over C: 기존 Access Token A 보유
    C ->> M: MCP 연결 요청
    M -->> C: 401 Unauthorized + PRM URL
    C ->> M: Protected Resource Metadata 조회
    M -->> C: resource, authorization_servers
    C ->> A: Authorization Server Metadata 조회
    A -->> C: token_endpoint 등

    opt Client Registration이 필요한 경우
        C ->> A: Client Registration
        A -->> C: client_id
    end

    rect rgb(230, 240, 255)
        C ->> A: Token Exchange
        Note over C, A: subject_token = Token A<br/>resource = MCP Server URI
        Note over A: 입력 토큰 및 교환 정책 검증
        A -->> C: Issued Token = Token B
    end

    Note over C: Token B 보관<br/>aud = MCP Server
    C ->> M: MCP Request + Bearer Token B
    Note over M: Token B 및 접근 권한 검증
    M -->> C: MCP Response
```

여기서 Client Registration은 OAuth Client의 식별 정보를 확보하는 과정이며, 그 자체로 Access Token을 발급하지는 않는다.

PRM을 통해 Authorization Server를 발견하더라도 기존 Access Token을 보내기 전에 해당 서버가 신뢰할 수 있는 교환 대상인지 확인해야 한다.
MCP Client와 Authorization Server가 이 Grant Type을 지원하고 교환 정책이 허용한다면 추가적인 사용자 인증이나 동의 절차 없이 MCP Server용 토큰을 발급받을 수 있다.

#### MCP에서의 resource 파라미터

앞서 RFC 8693의 요청 파라미터를 살펴볼 때 `resource`는 선택 사항이었다.

하지만 [MCP Authorization 명세](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)에서는 [RFC 8707](https://www.rfc-editor.org/rfc/rfc8707)에 따른 Resource Indicators의 사용을 요구한다.

MCP Client는 인가 요청과 토큰 요청에 모두 `resource` 파라미터를 포함해야 하며, 접근하고자 하는 MCP Server의 Canonical URI를 사용해야 한다.

예를 들어 다음과 같다.

```text
resource=https://mcp.example.com/mcp
```

따라서 MCP Server에 접근하기 위한 Token Exchange 요청에서도 대상 리소스를 명시해야 한다.

```text
grant_type=urn:ietf:params:oauth:grant-type:token-exchange
subject_token=<TOKEN_A>
subject_token_type=urn:ietf:params:oauth:token-type:access_token
resource=https://mcp.example.com/mcp
scope=tools:projects:get
```

위 요청은 설명을 위해 URL 인코딩과 Client 인증 부분을 생략하였다.

### Server 주도 Token Exchange

이번에는 MCP Client가 이미 MCP Server에 접근하기 위한 Access Token을 보유하고 있으며, MCP Server가 사용자를 대신하여 Backend API를 호출하는 상황을 생각해 보자.

```mermaid
sequenceDiagram
    autonumber
    participant C as MCP Client
    participant M as MCP Server
    participant A as Authorization Server
    participant B as Backend API
    Note over C: Access Token B 보유<br/>aud = MCP Server
    C ->> M: MCP Request + Bearer Token B
    Note over M: Token B 및 Tool 실행 권한 검증

    rect rgb(230, 240, 255)
        M ->> A: Token Exchange
        Note over M, A: subject_token = Token B<br/>resource = Backend API URI
        Note over A: 입력 토큰 및 교환 정책 검증
        A -->> M: Issued Token = Token C
    end

    Note over M: Token C 보유<br/>aud = Backend API
    M ->> B: API Request + Bearer Token C
    Note over B: Token C 및 접근 권한 검증
    B -->> M: API Response
    M -->> C: MCP Response
```

이때 MCP Server는 MCP Client의 요청을 처리하는 Resource Server이면서, Backend API에 접근하기 위한 토큰을 요청하는 OAuth Client의 역할도 수행한다.

MCP Client는 Backend API에 접근하기 위한 Access Token을 직접 발급받거나 관리할 필요가 없다.

위 다이어그램에서는 설명을 단순화하기 위해 하나의 Authorization Server를 사용했다.

실제로는 MCP Server와 Backend API가 서로 다른 Authorization Server를 사용할 수도 있다.

이 경우 Backend API의 Authorization Server가 기존 토큰의 Issuer를 신뢰하고, 해당 토큰을 기반으로 하는 교환 요청을 허용하도록 별도의 신뢰 관계와 인가 정책을 구성해야 한다.

### Client 주도와 Server 주도 Token Exchange 비교

이 글에서는 **어느 쪽이 OAuth Client로서 토큰 교환을 요청하는지**에 따라 두 방식을 구분했다. RFC 8693에서는 이 두 방식을 따로 분류하지 않는다.

| 구분                             | Client 주도     | Server 주도      |
|----------------------------------|-----------------|------------------|
| 교환을 요청하는 OAuth Client     | MCP Client      | MCP Server       |
| Subject Token의 대상             | 기존 서비스     | MCP Server       |
| Issued Token의 용도              | MCP Server 접근 | Backend API 호출 |
| Issued Token 보관 및 재발급 담당 | MCP Client      | MCP Server       |
| Issued Token 검증 담당           | MCP Server      | Backend API      |

### 두 방식을 함께 사용하는 경우

MCP Client가 Token A를 Token B로 교환하고, 이어서 MCP Server가 Token B를 Token C로 교환하는 경우를 살펴보자.

```mermaid
sequenceDiagram
    autonumber
    participant C as MCP Client
    participant A as Authorization Server
    participant M as MCP Server
    participant B as Backend API
    Note over C: 기존 Access Token A 보유

    rect rgb(230, 240, 255)
        Note over C, A: Client 주도 Token Exchange
        C ->> A: Token Exchange (Subject Token = Token A)
        A -->> C: Issued Token = Token B (aud = MCP Server)
    end

    C ->> M: MCP Request + Bearer Token B
    Note over M: Token B 및 Tool 실행 권한 검증

    rect rgb(230, 250, 235)
        Note over M, A: Server 주도 Token Exchange
        M ->> A: Token Exchange (Subject Token = Token B)
        A -->> M: Issued Token = Token C (aud = Backend API)
    end

    M ->> B: API Request + Bearer Token C
    Note over B: Token C 및 접근 권한 검증
    B -->> M: API Response
    M -->> C: MCP Response
```

여기서 Token B는 첫 번째 교환에서 MCP Client가 발급받은 Issued Token이자 두 번째 교환에서 MCP Server가 제출하는 Subject Token이다.

예를 들어 Backend API용 Token C가 만료되면 사용자가 다시 로그인해야 할까?
Token B가 유효하고 재교환이 허용된다면 MCP Server가 Token C를 다시 발급받으면 된다. MCP Client는 Token C의 값이나 만료 시점을 알 필요가 없다.

위 그림에서는 Client 인증과 `resource`, `scope`, `actor_token` 등의 세부 파라미터를 생략했다.
교환을 연속으로 수행해도 Delegation Chain이 자동으로 형성되거나 권한이 단계마다 줄어들지는 않는다. 이는 Authorization Server의 정책에 달려 있다.

### MCP Client의 토큰 관리

#### 여러 MCP Server의 토큰 관리

여러 MCP Server에 연결한다고 해서 항상 Token Exchange가 필요한 것은 아니다.
각 서버에 대해 별도로 OAuth 인가를 받을 수도 있다. 이 경우 Client는 각 연결에서 발급받은 자격 증명으로 해당 서버에 접근한다.

여기서는 조직이 GitHub 연동용, Slack 연동용, 사내 업무용 MCP Server를 직접 운영한다고 가정한다.
세 서버는 같은 Authorization Server를 신뢰하고, 이 Authorization Server는 Token A를 각 서버용 토큰으로 교환하는 것을 허용한다.

앞에서 MCP Server에 접근할 때 사용한 Token B를 대상별로 구분해 각각 Token B1, B2, B3라고 부르겠다.

```mermaid
flowchart TD
    AS[Authorization Server]
    subgraph Client[MCP Client]
        TM[Token Manager]
        Store["자격 증명 저장소<br/>기존 Token A 및 갱신용 Refresh Token<br/>서버별 Token B1, B2, B3"]
        TM <-->|조회 및 저장| Store
    end
    TM -->|Token A와 교환 대상 제출| AS
    AS -->|대상에 맞는 토큰 발급| TM
    TM -->|Token B1| G[GitHub MCP Server]
    TM -->|Token B2| S[Slack MCP Server]
    TM -->|Token B3| I[Internal MCP Server]
```

여기서 Token Manager는 토큰 선택과 갱신을 담당하는 Client 내부 모듈의 예시다.
Token A는 다시 교환할 때 사용할 수 있도록 보관하고, 교환으로 발급받은 토큰은 각 연결에 맞춰 따로 관리한다.

예를 들어 GitHub MCP Server에서 발견한 `list_repositories`를 호출할 때는 어떤 토큰을 선택할까?

1. `tools/list`에서 해당 Tool을 제공한 서버와 호출에 사용할 계정을 확인한다. 서로 다른 서버가 같은 이름의 Tool을 제공할 수도 있다.
2. 해당 연결의 인가 서버, Client ID, 사용자 계정과 대상 리소스에 맞는 토큰을 찾는다.
3. Token B1이 유효하고 필요한 권한이 있다면 `tools/call` 요청에 `Authorization: Bearer <Token B1>`을 포함한다.

Token B1이 만료되어도 Token B2나 B3를 대신 보낼 수는 없다. 두 토큰은 각각 다른 MCP Server를 대상으로 발급되었기 때문이다.

#### 자격 증명 저장소

그렇다면 Claude Desktop이나 Codex로 여러 MCP Server에 연결할 때 자격 증명은 모두 내 컴퓨터에 저장될까?

실제 저장 위치는 제품과 연결 방식에 따라 다르다.

- [Claude Desktop의 원격 커넥터](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)는 Anthropic의 클라우드에서 원격 MCP Server에 연결한다. 데스크톱 앱을 사용한다는 사실만으로 토큰이 로컬에 저장된다고 볼 수 없다.
- [Codex 설정 문서](https://developers.openai.com/codex/config-reference/)에 따르면 `mcp_oauth_credentials_store`로 MCP OAuth 자격
  증명의 저장 방식을 지정할 수 있다. 지원하는 값은 `auto`, `file`, `keyring`이다.

이 두 사례만으로 각 제품이 RFC 8693 기반의 토큰 교환을 기본으로 수행한다고 볼 수는 없다.

#### 토큰 만료 및 재교환

GitHub MCP Server용 Token B1이 만료되면 MCP Client는 먼저 교환에 사용할 Token A를 확인한다.
Token A가 유효하면 바로 재교환을 요청하고, 만료되었다면 갱신하거나 사용자 인가를 다시 받아야 한다.

아래는 Token A에만 Refresh Token이 발급되고, 갱신과 재교환이 허용되는 경우의 예시다.

```mermaid
flowchart TD
    R[GitHub MCP Server에 Tool 호출 필요] --> B{만료되지 않은 Token B1이 있는가?}
    B -->|예| Call[Token B1을 사용해 tools/call 요청]
    B -->|없거나 만료됨| A{Token A가 유효한가?}
    A -->|예| E[GitHub MCP Server용 토큰 교환 요청]
    A -->|아니요| F{Refresh Token을 사용할 수 있는가?}
    F -->|예| Renew[Token A 갱신]
    F -->|아니요| Auth[사용자 인가를 거쳐 Token A 재발급]
    Renew --> E
    Auth --> E
    E --> Save[새 Token B1 저장]
    Save --> Call
```

반대로 Token A가 먼저 만료되어도 Token B1이 여전히 유효하고 사용이 허용된다면 그대로 호출할 수 있다.
Slack용 Token B2와 Internal MCP Server용 Token B3도 각 연결에서 필요할 때 확인하면 된다.

#### 토큰은 유효하지만 Scope가 부족하다면?

GitHub 연동용 MCP Server에서 저장소 목록을 조회할 때 쓴 Token B1을 사용해 이슈도 작성할 수 있을까?
이 서버에서 이슈 작성에 필요한 `issues:write`가 Token B1에 없다면 같은 권한으로 토큰을 다시 발급받아도 요청은 실패한다.

이때 MCP Server는 다음과 같이 필요한 Scope를 알려 줄 수 있다.

```http
HTTP/1.1 403 Forbidden
WWW-Authenticate: Bearer error="insufficient_scope", scope="issues:write", resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource"
```

[MCP의 Step-Up Authorization 절차](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization#step-up-authorization-flow)에 따라 MCP Client는 이 서버에 대해 이전에 요청한 Scope에 `issues:write`를 더해 다시 인가를 요청할 수 있다.

예를 들어 기존에 `repos:read`를 요청했다면 이번에는 `repos:read issues:write`를 요청한다.

추가 권한은 Authorization Server의 정책과 필요한 사용자 동의에 따라 부여된다.
권한을 확보하면 새 토큰으로 원래 요청을 다시 시도하되, 같은 오류가 반복되면 재시도를 중단한다.

### MCP Server의 토큰 관리

#### 요청마다 토큰을 교환해야 할까?

다시 MCP Server가 Token B를 받아 Backend API를 호출하는 경우를 살펴보자.
MCP Server는 요청마다 Token B를 교환해 Token C를 사용한 뒤 폐기할 수 있다.

같은 권한으로 Backend API를 자주 호출한다면 유효기간 동안 Token C를 캐싱하여 재사용할 수도 있다.

예를 들어 Token C의 유효기간이 5분이고 Refresh Token은 발급되지 않는 상황을 생각해 보자.

```mermaid
sequenceDiagram
    participant C as MCP Client
    participant M as MCP Server
    participant A as Authorization Server
    participant B as Backend API
    C ->> M: Tool 실행 요청 (Token B)
    M ->> M: Token B 및 Tool 실행 권한 검증

    alt 현재 요청에 사용할 수 있는 Token C가 캐시에 있음
        M ->> M: 캐시에서 Token C 조회
    else Token C가 없거나 만료됨
        M ->> A: Token B로 교환 요청
        A -->> M: 새 Token C 발급 (유효기간 5분)
        M ->> M: 새 Token C 캐싱
    end

    M ->> B: API 호출 (Token C)
    B -->> M: API 응답
    M -->> C: Tool 실행 결과
```

여기서 중요한 점은 **캐시를 조회하기 전에 이번 요청의 Token B와 Tool 실행 권한을 검증한다**는 것이다.
Token B가 만료되었다면 캐시에 유효한 Token C가 남아 있어도 해당 요청을 거부해야 한다.

[RFC 8693 §2.2.1](https://www.rfc-editor.org/rfc/rfc8693#section-2.2.1)에 따르면 임시 자격 증명을 다른 임시 자격 증명으로 교환할 때는 일반적으로
Refresh Token을 발급하지 않는다.

위 예시처럼 다음 요청에 포함된 Token B로 다시 교환하면 MCP Server는 재교환을 위해 Token B를 요청 간에 보관할 필요도 없다.

#### 토큰 캐싱 시 고려사항

캐시를 사용한다면 **같은 API를 호출한다는 이유만으로 다른 사용자의 토큰을 재사용해서는 안 된다.**

같은 사용자라고 하더라도 서로 다른 테넌트, 권한 범위 또는 위임 관계를 가지고 있을 수 있다.

따라서 캐시를 구성할 때는 다음과 같은 정보를 고려해야 한다.

- Authorization Server 및 Issuer
- 사용자 식별자
- Client 식별자
- 테넌트 식별자
- 원본 자격 증명의 식별 정보
- Actor 및 위임 관계
- 대상 리소스 및 Audience
- 요청 및 발급된 Scope

원본 토큰을 구분해야 한다면 토큰 원문을 캐시 키에 포함하기보다는 안전한 방식으로 생성한 식별값을 사용하는 것이 좋다.

캐시의 유효기간도 토큰의 남은 유효기간을 넘지 않도록 설정해야 한다.

실제 API 호출에 필요한 시간과 서버 간의 시간 차이를 고려하여 만료 시점보다 조금 일찍 캐시를 무효화하는 방법도 고려할 수 있다.

```text
Cache TTL
  = max(
      0,
      Issued Token Remaining TTL - Safety Margin
    )
```

단일 인스턴스라면 메모리 캐시를, 여러 인스턴스에서 토큰을 공유해야 한다면 Redis 같은 공유 저장소를 고려할 수 있다.

어느 쪽이든 토큰 원문이 로그에 남지 않도록 하고 저장소 접근 권한을 제한해야 한다.

#### 캐싱된 토큰과 권한 회수

그렇다면 Token C를 캐싱한 이후 사용자의 권한이 회수되면 어떻게 될까?

```mermaid
sequenceDiagram
    participant C as MCP Client
    participant M as MCP Server
    participant A as Authorization Server
    participant B as Backend API
    C ->> M: Tool 실행 요청 (Token B)
    M ->> A: Token Exchange
    A -->> M: Token C (TTL 5분)
    M ->> M: Token C 캐싱
    Note over A: 1분 후 사용자 권한 회수
    C ->> M: 새로운 Tool 실행 요청 (Token B)
    Note over M: 변경된 권한을 확인하지 못한 경우
    M ->> B: 캐싱된 Token C로 API 호출

    alt 권한 회수 상태를 확인하는 경우
        B -->> M: 요청 거부
    else 토큰의 기존 Claim만 검증하는 경우
        B -->> M: 요청이 허용될 수 있음
    end
```

이 예시에서는 권한 회수 시점에 Token C의 유효기간이 4분 남아 있다.
Backend API가 토큰에 기록된 권한만 확인하면 그동안 프로젝트 접근을 계속 허용할 수 있다.

권한 회수를 즉시 반영해야 한다면 MCP Server에서 캐시를 비우는 것만으로는 부족하다.
이미 발급된 Token C로 요청이 들어올 수 있으므로 Backend API에서도 현재 접근 권한을 확인해야 한다.

### Tool 단위 권한 위임

MCP Client가 `tools/list`로 `get_project`라는 Tool을 발견했다. 이 Tool을 호출하려면 Client가 Project API의 주소와 필요한 Scope까지 알아야 할까?

Server 주도 교환에서는 MCP Client가 Tool을 제공한 MCP Server에 요청을 보내고, **MCP Server가 호출할 Backend API와 필요한 권한을 결정한다.**

#### tools/list로 알 수 있는 정보

[MCP Tools 명세](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)에 따르면 MCP Server는 요청에 제시된 자격 증명의
권한에 따라 서로 다른 Tool 목록을 반환할 수 있다.

**`tools/list`에 표시된 Tool도 실행 시점에는 권한이 없을 수 있다.**
목록을 조회한 뒤 사용자의 권한이 바뀌거나 `tools/call` 요청에 다른 자격 증명이 사용될 수 있기 때문이다.

예를 들어 `tools/list` 응답의 `tools` 배열에 다음과 같은 항목이 있다고 가정해 보자.

```json
{
  "name": "get_project",
  "description": "프로젝트 ID로 프로젝트를 조회한다.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "projectId": {
        "type": "string"
      }
    },
    "required": [
      "projectId"
    ]
  }
}
```

MCP Client는 이 정보로 `get_project`를 호출할 때 `projectId`를 전달해야 한다는 것을 알 수 있다.
Backend API에 접근하기 위한 `resource`와 `scope`는 MCP가 Tool 정의에 포함하도록 요구하는 항목이 아니다.

#### Tool을 호출하면 교환 대상은 어떻게 결정할까?

MCP Server는 Tool 구현이나 서버 설정에서 호출할 API와 필요한 권한을 다음과 같이 매핑할 수 있다.

| Tool             | Backend API 요청        | 교환 요청의 `resource`             | 교환 요청의 `scope` |
|------------------|-------------------------|------------------------------------|---------------------|
| `get_project`    | `GET /projects/{id}`    | `https://api.example.com/projects` | `projects:read`     |
| `update_project` | `PATCH /projects/{id}`  | `https://api.example.com/projects` | `projects:write`    |
| `delete_project` | `DELETE /projects/{id}` | `https://api.example.com/projects` | `projects:delete`   |
| `get_user`       | `GET /users/{id}`       | `https://api.example.com/users`    | `users:read`        |

이제 MCP Client가 `tools/call`의 `params`에 다음 값을 담아 보낸다고 가정해 보자.

```json
{
  "name": "get_project",
  "arguments": {
    "projectId": "123"
  }
}
```

여기서 `projectId`는 **어떤 프로젝트를 조회할지** 결정한다. **어느 API에 어떤 권한을 요청할지**는 MCP Server가 `get_project`에 대한 매핑을 보고 결정한다.

앞선 예시에서 MCP Server에 접근할 때 사용한 Token B를 그대로 사용해 보자. 캐시에 재사용할 토큰이 없고 교환이 허용되는 경우의 흐름이다.

```mermaid
sequenceDiagram
    participant C as MCP Client
    participant M as MCP Server
    participant A as Authorization Server
    participant P as Project API
    C ->> M: tools/list (Token B)
    M -->> C: get_project, get_user 등
    C ->> M: tools/call get_project (Token B, projectId = 123)
    M ->> M: Token B 및 get_project 실행 권한 검증
    M ->> M: get_project에 매핑된 resource와 scope 조회
    M ->> A: Token Exchange (subject_token = Token B)
    Note over M, A: resource = https://api.example.com/projects<br/>scope = projects:read
    A ->> A: 교환 대상 및 요청 권한 검증
    A -->> M: Project API용 Token C 발급
    M ->> P: GET /projects/123 (Token C)
    P ->> P: Token C 및 프로젝트 접근 권한 검증
    P -->> M: 프로젝트 조회 결과
    M -->> C: Tool 실행 결과
```

같은 Token B로 `get_user`를 호출하면 어떻게 될까?

여기서는 Token B로 `get_project`와 `get_user`를 모두 실행할 수 있다고 가정한다.

MCP Server는 `resource`를 `https://api.example.com/users`로, `scope`를 `users:read`로 지정해 교환을 요청할 수 있다.

Authorization Server가 이 요청도 허용하면 **동일한 Subject Token으로 서로 다른 리소스에 사용할 Issued Token을 발급받을 수 있다.**

#### Tool 실행 시점에 필요한 권한만 요청하기

사용자에게 프로젝트 수정과 삭제 권한이 있어도 `get_project`를 실행하는 시점에는 `projects:read`만 가진 단기 토큰을 요청할 수 있다.
이처럼 작업에 필요한 시점에 자격 증명을 발급하는 방식을 JIT Credentials (Just-in-Time Credentials)라고 한다.

ID가 123인 프로젝트를 조회할 때 각 서버는 다음 사항을 확인해야 한다.

- **MCP Server**는 `tools/call` 요청마다 `get_project` 실행 권한을 확인한다. LLM이나 Client가 보낸 인자로 미리 정한 교환 대상과 권한을 바꿀 수 없도록 한다.
- **Authorization Server**는 MCP Server가 Token B를 근거로 Project API의 `projects:read` 권한을 요청할 수 있는지 검증한다.
- **Project API**는 Token C와 `projects:read` 권한을 확인하고, 사용자가 소속 조직과 테넌트의 정책에 따라 해당 프로젝트에 접근할 수 있는지 검증한다.

데이터 삭제와 같이 민감한 작업이라면 Human-in-the-Loop를 통한 사용자 승인도 별도로 고려할 필요가 있다.

## 마치며

처음에는 MCP Server가 Backend API를 호출할 때 어떤 Access Token을 사용해야 하는지 궁금해서 Token Exchange를 공부하기 시작했다.

단순히 기존 토큰을 다른 토큰으로 교환하는 과정이라고 생각했지만, 관련 명세를 살펴보면서 생각보다 고려해야 할 부분이 많다는 것을 알게 되었다.

어떤 사용자의 권한인지, 실제로 행동하는 주체는 누구인지, 어떤 서비스에 접근하려는 것인지, 그리고 어느 정도의 권한이 필요한지를 구분해야 했다.

특히 OAuth 2.0 Token Exchange를 살펴보면서 기존 토큰을 새로운 토큰으로 교환하는 것보다, **어떤 근거로 어떤 권한을 가진 토큰을 발급할 것인지 결정하는 과정이 더 중요하다**는 생각이 들었다.

RFC 8693은 토큰 교환을 위한 프로토콜과 위임 관계를 표현하는 방법을 정의하지만, 최소 권한 원칙이나 권한 상승 방지, 연쇄적인 권한 회수까지 자동으로 보장하지는 않는다.

결국 이러한 요구사항을 충족하기 위한 신뢰 관계와 인가 정책은 시스템에서 별도로 설계해야 한다.

앞으로 여러 서비스와 AI Agent가 사용자를 대신하여 작업을 수행하는 환경이 많아질수록 이러한 권한 위임에 대한 고민도 더욱 중요해질 것 같다.

**누구의 권한을, 누가, 어떤 리소스에 대해, 어느 범위까지, 언제까지 위임받을 수 있는가?**

## 참고 자료

### OAuth 및 JWT

- [RFC 6749 — The OAuth 2.0 Authorization Framework](https://www.rfc-editor.org/rfc/rfc6749)
- [RFC 6750 — The OAuth 2.0 Authorization Framework: Bearer Token Usage](https://www.rfc-editor.org/rfc/rfc6750)
- [RFC 7009 — OAuth 2.0 Token Revocation](https://www.rfc-editor.org/rfc/rfc7009)
- [RFC 7519 — JSON Web Token (JWT)](https://www.rfc-editor.org/rfc/rfc7519)
- [RFC 7523 — JSON Web Token (JWT) Profile for OAuth 2.0 Client Authentication and Authorization Grants](https://www.rfc-editor.org/rfc/rfc7523)
- [RFC 7662 — OAuth 2.0 Token Introspection](https://www.rfc-editor.org/rfc/rfc7662)
- [RFC 8628 — OAuth 2.0 Device Authorization Grant](https://www.rfc-editor.org/rfc/rfc8628)
- [RFC 8693 — OAuth 2.0 Token Exchange](https://www.rfc-editor.org/rfc/rfc8693)
- [RFC 8707 — Resource Indicators for OAuth 2.0](https://www.rfc-editor.org/rfc/rfc8707)
- [RFC 9068 — JWT Profile for OAuth 2.0 Access Tokens](https://www.rfc-editor.org/rfc/rfc9068)
- [RFC 9700 — Best Current Practice for OAuth 2.0 Security](https://www.rfc-editor.org/rfc/rfc9700)
- [RFC 9728 — OAuth 2.0 Protected Resource Metadata](https://www.rfc-editor.org/rfc/rfc9728)

### OBO

- [Microsoft Identity Platform and OAuth 2.0 On-Behalf-Of Flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-on-behalf-of-flow)

### MCP

- [MCP Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [MCP Security Best Practices](https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices)
- [Claude Desktop — Custom Connectors Using Remote MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
- [OpenAI Codex — Configuration Reference](https://developers.openai.com/codex/config-reference/)
