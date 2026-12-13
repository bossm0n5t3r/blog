+++
date = 2026-12-13T12:00:00+09:00
title = "OAuth 2.0 Token Exchange(RFC 8693): 토큰 교환과 권한 위임"
description = "OAuth 2.0 Token Exchange(RFC 8693)가 필요한 이유와 동작 원리, Impersonation, Delegation, Scope Downscoping 및 MCP 환경에서의 활용 방법을 살펴본다."
authors = ["Ji-Hoon Kim"]
tags = ["Security", "OAuth", "Token Exchange", "Authorization", "MCP"]
presentation = false
+++

## 개요

일반적으로 `OAuth`를 연동할 때는 `Authorization Code`를 `Access Token`으로 교환하거나, `Refresh Token`을 이용하여 새로운 `Access Token`을 발급받는다.

그렇다면 이미 발급받은 `Access Token`을 기반으로 다른 서비스에서 사용할 새로운 `Access Token`을 발급받을 수는 없을까?

이번 글에서는 이를 위한 표준 프로토콜인 `OAuth 2.0 Token Exchange(RFC 8693)`를 살펴보고자 한다.

## 기존 `OAuth 2.0`의 `Grant Type`

`OAuth 2.0`에서는 다양한 방식으로 `Access Token`을 발급받을 수 있다.

| Grant Type           | 토큰 발급의 근거                   |
|----------------------|------------------------------------|
| Authorization Code   | 사용자가 인가한 Authorization Code |
| Client Credentials   | Client 자신의 자격증명             |
| Refresh Token        | 기존 Refresh Token                 |
| Device Authorization | 사용자가 승인한 Device Code        |
| Token Exchange       | 기존 Security Token                |

`Token Exchange`는 `RFC 8693`에서 정의한 `OAuth 2.0` 확장 `Grant Type`이다.

---

## Token Exchange가 필요한 이유

사용자가 `Service A`를 호출하고, `Service A`가 사용자를 대신하여 `Service B`를 호출하는 상황을 가정해 보자.

```text
User
  |
  | Access Token A
  v
Service A
  |
  | ???
  v
Service B
```

`Service A`는 어떤 자격증명으로 `Service B`를 호출해야 할까?

### 기존 Access Token 전달

가장 단순한 방법은 사용자가 전달한 `Access Token`을 그대로 다른 서비스에 전달하는 것이다.

```text
User -- Token A --> Service A -- Token A --> Service B
```

구현은 단순하지만 다음과 같은 문제가 발생할 수 있다.

- `Token A`의 `Audience`가 `Service B`와 일치하지 않음
- `Service B`에 불필요한 권한까지 전달
- 실제 실행 주체를 구분하기 어려움
- 서비스 간 신뢰 경계가 불명확해짐
- 토큰 탈취 시 피해 범위 증가

특히 `Service A`만을 대상으로 발급된 `Access Token`이라면 `Service B`는 해당 토큰을 거부해야 한다.

사용자가 `Service A`에 접근할 권한을 가지고 있다는 사실이 `Service B`에도 접근할 수 있다는 의미는 아니기 때문이다.

### Client Credentials

또 다른 방법은 `Service A`가 자신의 자격증명으로 새로운 `Access Token`을 발급받는 것이다.

```text
User -- Token A --> Service A
                       |
                       | Client Credentials
                       v
                Authorization Server
                       |
                       | Token B
                       v
                   Service A
                       |
                       | Token B
                       v
                   Service B
```

`Client Credentials Grant`를 사용하면 `Service A` 자체에 부여된 권한으로 `Service B`를 호출할 수 있다.

배치, 스케줄러, 서비스 자체의 백그라운드 작업처럼 사용자와 관계없는 작업에는 적절한 방식이다.

하지만 `Service B`에서도 사용자의 권한을 기반으로 접근을 제어해야 한다면 문제가 달라진다.

`Client Credentials`로 발급받은 토큰은 기본적으로 `Client` 자신의 권한을 나타내므로, 누구의 권한을 위임받아 행동하는지 표현하기 어렵다.

### Token Exchange

`Token Exchange`를 활용하면 `Service A`는 기존 Token A를 기반으로 `Service B`에 적합한 `Token B`를 요청할 수 있다.

```text
User -- Token A --> Service A
                       |
                       | Token Exchange
                       v
                Authorization Server
                       |
                       | Token B
                       v
                   Service A
                       |
                       | Token B
                       v
                   Service B
```

`Authorization Server`의 정책에 따라 새로운 토큰에는 다음과 같은 정보를 포함할 수 있다.

- 대상 서비스에 적합한 `Audience`
- 작업에 필요한 최소 `Scope`
- 제한된 유효기간
- 권한의 원래 주체와 실제 실행 주체

기존 사용자의 권한을 기반으로 동작하면서도 서비스별 신뢰 경계와 권한 범위를 분리할 수 있다.

### 세 가지 방식 비교

| 구분             | 기존 토큰 전달   | Client Credentials | Token Exchange        |
|------------------|------------------|--------------------|-----------------------|
| 토큰             | 기존 토큰        | 새로운 토큰        | 새로운 토큰           |
| 권한의 근거      | 기존 토큰        | Client 자체 권한   | 기존 토큰과 교환 정책 |
| Audience 변경    | 불가             | 가능               | 가능                  |
| 사용자 위임 표현 | 기존 토큰에 의존 | 기본적으로 없음    | 가능                  |
| 권한 축소        | 토큰 자체는 불변 | 정책에 따라 가능   | 정책에 따라 가능      |

모든 서비스 간 호출에 `Token Exchange`가 필요한 것은 아니다.

서비스가 자신의 권한으로 동작하는지, 사용자의 권한을 위임받아 동작하는지에 따라 적절한 방식을 선택해야 한다.

## OAuth 2.0 Token Exchange (RFC 8693)

[RFC 8693](https://www.rfc-editor.org/rfc/rfc8693)은 2020년 1월에 발행된 OAuth 2.0 확장 규격으로, 기존 `Security Token`을 기반으로 새로운
`Security Token`을 요청하고 발급받는 프로토콜을 정의한다.

이 과정에서 `Authorization Server`는 `STS(Security Token Service)`의 역할을 수행한다.

`STS`는 기존 보안 토큰을 검증하고, 신뢰 관계와 인가 정책을 평가하여 새로운 보안 토큰을 발급하는 시스템이다.

`Token Exchange`는 반드시 `Access Token`을 `Access Token`으로 교환하는 것에 한정되지 않는다.

구현체가 지원하는 범위에 따라 `JWT`, `ID Token`, `SAML Assertion` 등 다양한 유형의 보안 토큰을 교환할 수 있다.

### 요청 파라미터

`Token Exchange`는 별도의 `Endpoint`를 사용하는 것이 아니라 기존 `OAuth Token Endpoint`에 새로운 `Grant Type`을 전달하는 방식으로 동작한다.

```text
urn:ietf:params:oauth:grant-type:token-exchange
```

주요 요청 파라미터는 다음과 같다.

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

`actor_token_type`은 `actor_token`을 제공한 경우 반드시 포함해야 하며, `Actor Token`이 없다면 포함해서는 안 된다.

### Subject, Actor, Client

`Token Exchange`를 이해하기 위해서는 세 가지 주체를 구분해야 한다.

| 구분    | 의미                         |
|---------|------------------------------|
| Subject | 누구를 대신하여 행동하는가?  |
| Actor   | 누가 대신 행동하는가?        |
| Client  | 누가 토큰 교환을 요청하는가? |

예를 들어 다음과 같은 구성이 가능하다.

```text
Subject : user-123
Actor   : project-agent
Client  : mcp-server
```

`subject_token`은 권한 위임의 대상이 되는 주체의 신원을 나타내고, `actor_token`은 실제로 대신 행동할 주체의 신원을 나타낸다.

`Actor`와 `OAuth Client`가 동일한 서비스일 수도 있지만 반드시 동일해야 하는 것은 아니다.

또한 `Actor Token`은 `OAuth Client`의 인증 정보를 대신하지 않는다.

### 요청 예시

`Service A`가 사용자의 `Access Token`을 기반으로 `Project API`에 접근하기 위한 새로운 `Access Token`을 요청한다고 가정해 보자.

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
  --data-urlencode "scope=projects:read" \
  --data-urlencode \
    "requested_token_type=urn:ietf:params:oauth:token-type:access_token"
```

위 예시에서는 `Client` 인증 방식으로 `client_secret_basic`을 사용했다.

실제 환경에서는 `private_key_jwt`, `mTLS` 등의 `Client` 인증 방식도 고려할 수 있다.

`resource`와 `audience`는 모두 새 토큰의 사용 대상을 지정하기 위한 파라미터다.

`resource`는 URI를 사용하고, `audience`는 Authorization Server와 Client가 이해할 수 있는 논리적 식별자를 사용한다.

### 응답 예시

`Authorization Server`가 교환 요청을 허용하면 다음과 같은 응답을 받을 수 있다.

```json
{
  "access_token": "<ISSUED_ACCESS_TOKEN>",
  "issued_token_type": "urn:ietf:params:oauth:token-type:access_token",
  "token_type": "Bearer",
  "expires_in": 300,
  "scope": "projects:read"
}
```

여기서 `issued_token_type`과 `token_type`의 차이에 주목할 필요가 있다.

- `issued_token_type`: 어떤 종류의 보안 토큰을 발급했는가?
- `token_type`: 발급된 Access Token을 어떻게 사용하는가?

`Token Exchange`는 `Access Token` 이외의 보안 토큰도 발급할 수 있으므로 두 값을 구분한다.

위 예시의 유효기간인 300초는 설명을 위한 설정값이며 `RFC`에서 정한 기본값은 아니다.

### 오류 응답

`RFC 8693`에서는 유효하지 않거나 정책상 허용되지 않는 입력 토큰에 대해 `invalid_request` 오류를 반환하도록 규정한다.

요청한 대상 서비스에 대한 토큰을 발급할 수 없다면 `invalid_target` 오류를 반환하는 것이 권장된다.

```json
{
  "error": "invalid_target",
  "error_description": "The requested target is not allowed."
}
```

단순히 유효한 `Access Token`을 가지고 있다는 이유만으로 토큰 교환을 허용해서는 안 된다.

## Impersonation과 Delegation

`RFC 8693`에서는 토큰 교환에 활용되는 두 가지 인가 의미를 설명한다.

- Impersonation (사칭)
- Delegation (위임)

두 개념의 가장 큰 차이는 권한을 위임받아 행동하는 주체의 신원을 구분할 수 있는가에 있다.

[RFC 8693 Appendix A](https://www.rfc-editor.org/rfc/rfc8693#appendix-A)에서는
`subject_token`과 `actor_token`의 제공 여부에 따른 토큰 교환 예시를 설명한다.

- `subject_token`만 제공: Impersonation
- `subject_token`과 `actor_token`을 함께 제공: Delegation을 표현할 수 있음

두 토큰을 모두 제공하더라도 실제 위임 허용 여부와 발급되는 토큰의 구성은 `Authorization Server`의 정책에 따라 결정된다.

### Impersonation

`Impersonation`은 다른 주체인 것처럼 행동하는 방식이다.

예를 들어 `Service A`가 사용자의 권한을 기반으로 토큰을 교환한 결과가 다음과 같다고 가정해 보자.

```json
{
  "sub": "user-123",
  "aud": "project-api",
  "scope": "projects:read"
}
```

`Resource Server`는 해당 토큰을 통해 `user-123`의 권한으로 요청이 이루어졌음을 확인할 수 있다.

하지만 실제로 요청을 수행한 주체가 `Service A`라는 사실이 토큰에 별도로 표현되지 않는다면, 해당 토큰만으로는 실제 실행 주체를 구분하기 어렵다.

`Impersonation`이 반드시 악의적인 행위를 의미하는 것은 아니다. 특정 권한 범위에서 다른 주체의 신원으로 행동하도록 허용하는 정당한 인가 방식이 될 수도 있다.

### Delegation

`Delegation`은 다른 주체를 대신하여 행동하되 자신의 신원을 유지하는 방식이다.

`JWT`에서는 `RFC 8693`이 정의한 `act` Claim을 통해 이를 표현할 수 있다.

```json
{
  "sub": "user-123",
  "aud": "project-api",
  "scope": "projects:read",
  "act": {
    "sub": "service-a"
  }
}
```

위 토큰은 다음과 같은 의미를 가진다.

- 권한의 원래 주체: `user-123`
- 실제 실행 주체: `service-a`
- 대상 서비스: `project-api`
- 허용된 권한: `projects:read`

`Agentic AI` 환경에서는 사용자와 `Agent`의 신원을 구분하고 책임을 추적할 필요가 있으므로 `Delegation`을 우선 고려할 수 있다.

### act와 may_act

`RFC 8693`에서는 위임 관계를 표현하기 위한 `JWT Claim`을 정의한다.

| Claim     | 의미                                            |
|-----------|-------------------------------------------------|
| `sub`     | 토큰이 나타내는 주체                            |
| `act`     | 현재 위임받아 행동하는 주체                     |
| `may_act` | Subject를 대신하여 행동할 수 있도록 허용된 주체 |

`act`가 현재 누가 행동하고 있는지를 나타낸다면, `may_act`는 누가 대신 행동할 수 있는지를 나타낸다.

예를 들어 다음과 같은 `Subject Token`이 있을 수 있다.

```json
{
  "sub": "user-123",
  "may_act": {
    "sub": "project-agent"
  }
}
```

`Authorization Server`는 해당 `Claim`을 위임 정책 판단에 활용할 수 있다.

위임을 허용한 결과로 다음과 같은 토큰을 발급할 수 있다.

```json
{
  "sub": "user-123",
  "act": {
    "sub": "project-agent"
  }
}
```

다만 `may_act`가 존재하거나 `Actor Token`을 제출했다는 사실만으로 위임이 자동으로 허용되는 것은 아니다.

`Authorization Server`는 신뢰할 수 있는 `Issuer`가 발급한 토큰인지 확인하고, 해당 `Actor`에게 실제로 위임받을 권한이 있는지 검증해야 한다.

### Delegation Chain

여러 서비스 또는 `Agent`를 거쳐 권한이 위임되는 경우도 생각해 볼 수 있다.

```text
User -> Agent A -> Agent B -> Resource Server
```

`RFC 8693`에서는 중첩된 `act` Claim을 통해 위임 이력을 표현할 수 있다.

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

가장 바깥쪽 `act`는 현재 `Actor`를 나타내고, 내부에 중첩된 `act`는 이전 `Actor`의 이력을 나타낸다.

여기서 중요한 점은 이전 `Actor`의 권한을 현재 `Actor`의 권한으로 간주해서는 안 된다는 것이다.

[RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693#section-4.1)에 따르면 토큰을 사용하는 서비스는 접근 제어 시 최상위 `Claim`과 현재 `Actor`만
고려해야 한다.

이전 `Actor`는 정보 제공 및 감사 추적을 위한 이력이다.

`RFC 8693`은 위임 체인의 최대 깊이를 별도로 제한하지 않는다.

필요한 경우 Authorization Server에서 최대 위임 깊이, 교환 횟수, 순환 위임 방지 등의 정책을 구현해야 한다.

## OBO (On-Behalf-Of)와 Token Exchange

`OBO`는 기존 사용자 권한을 기반으로 중간 서비스가 사용자를 대신하여 다른 서비스를 호출하는 패턴이다.

```text
User -> Backend A -> Backend B
             |
             | On Behalf Of User
             v
       Authorization Server
```

`OAuth 2.0 Token Exchange`는 `OBO` 패턴을 구현하는 방법 중 하나다.

다만 `OBO`와 `Token Exchange`가 완전히 동일한 개념은 아니다.

예를 들어
[Microsoft Entra ID의 OBO Flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-on-behalf-of-flow)는
RFC 8693의 Token Exchange Grant가 아닌 JWT Bearer Grant를 사용한다.

```text
grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer
requested_token_use=on_behalf_of
```

`OBO`는 다른 주체를 대신하여 행동하는 아키텍처 패턴이고, `RFC 8693`은 새로운 보안 토큰을 요청하고 발급받기 위한 표준 프로토콜이라고 구분할 수 있다.

## `Scope Downscoping` (권한 축소)

`Token Exchange`를 활용하는 중요한 이유 중 하나는 위임 단계마다 필요한 권한만 부여할 수 있다는 점이다.

예를 들어 사용자가 다음과 같은 권한을 가지고 있다고 가정해 보자.

```text
User
  - projects:read
  - projects:write
  - projects:delete
       |
       v
Service A
  - projects:read
  - projects:write
       |
       v
Service B
  - projects:read
```

`Service B`에서 프로젝트를 조회하는 작업만 수행한다면 `projects:write`나 `projects:delete`까지 위임할 필요는 없다.

이처럼 필요한 권한만 남기는 것을 `Scope Downscoping`이라고 한다.

동일한 `Scope` 체계를 사용하는 서비스라면 다음과 같은 권한 축소 정책을 고려할 수 있다.

```text
Issued Scope
  = Requested Scope
  ∩ Delegated Scope
  ∩ Client Allowed Scope
  ∩ Resource Allowed Scope
  ∩ Subject Current Permissions
```

위 수식은 RFC에서 정의한 공식이 아니라 최소 권한 원칙을 적용하기 위한 설계 예시다.

서비스마다 서로 다른 `Scope` 체계를 사용한다면 별도의 권한 매핑 정책이 필요할 수도 있다.

중요한 것은 `Token Exchange` 자체가 자동으로 권한을 축소하는 기술은 아니라는 점이다.

어떤 권한을 새로운 토큰에 부여할 것인지는 `Authorization Server`의 인가 정책에 따라 결정된다.

## Token Exchange 구현 시 고려사항

`Token Exchange`에서 가장 중요한 부분은 토큰을 발급하는 행위 자체보다 어떤 교환 요청을 허용할 것인지 결정하는 과정이라고 생각한다.

### 교환 요청 검증

`Authorization Server`는 크게 두 가지 질문에 답할 수 있어야 한다.

1. 누가 요청하는가? (`Authentication`)
2. 해당 요청을 허용해도 되는가? (`Authorization`)

이를 위해 다음과 같은 검증을 수행해야 한다.

- 요청 `Client`의 신원과 `Token Exchange Grant` 사용 권한
- `Subject Token`과 `Actor Token`의 유효성
- `Subject`와 `Actor` 사이의 위임 관계
- 입력 토큰과 요청 `Client` 사이의 신뢰 관계
- 대상 `Resource` 및 `Audience`의 허용 여부
- 요청 `Scope`가 허용된 위임 범위에 속하는지 여부
- 의도하지 않은 권한 상승 발생 여부

유효한 토큰을 가지고 있다는 사실과 해당 토큰을 교환할 권한을 가지고 있다는 사실은 서로 다르다.

### 토큰 수명과 권한 회수

`Token Exchange`라는 이름만 보면 기존 토큰을 새로운 토큰으로 바꾸는 과정에서 기존 토큰이 사라진다고 생각할 수도 있다.

하지만 일반적인 `Token Exchange`는 기존 토큰의 유효성에 영향을 주지 않는다.

- 기존 `Subject Token`은 계속 유효할 수 있다.
- 기존 `Actor Token`도 계속 유효할 수 있다.
- 새로 발급된 토큰은 독립적인 유효기간을 가질 수 있다.
- 기존 토큰의 회수가 새 토큰의 즉각적인 회수를 보장하지 않는다.

따라서 위임된 토큰에는 짧은 유효기간을 적용하고, 필요한 경우 입력 토큰의 남은 유효기간을 초과하지 않도록 제한하는 정책을 고려할 수 있다.

```text
Issued Token TTL
  = min(Subject Token Remaining TTL, Policy TTL)
```

즉각적인 권한 회수가 필요하다면 `Token Introspection`, `Denylist`, 실시간 인가 검증 등의 추가적인 전략도 필요하다.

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

단, `Access Token`, `Refresh Token`, `Client Secret`, `Private Key` 등의 원문은 로그에 기록하지 않아야 한다.

## MCP 환경에서의 활용

개인적으로 `Token Exchange`에 관심을 가지게 된 가장 큰 이유는 `MCP Server`의 인증·인가 구조 때문이다.

`MCP Server`가 `Backend API`를 호출하는 상황을 생각해 보자.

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
                              | Token B
                              v
                          Backend API
```

이 구조에서 `Token A`와 `Token B`의 사용 대상을 분리할 수 있다.

| 구분      | Token A                | Token B                |
|-----------|------------------------|------------------------|
| 대상      | MCP Server             | Backend API            |
| 권한      | MCP 접근에 필요한 권한 | API 호출에 필요한 권한 |
| 사용 주체 | MCP Client             | MCP Server             |

`MCP Server`가 자신을 대상으로 발급되지 않은 토큰을 검증 없이 받아들여 외부 API에 전달하는 `Token Passthrough`는 `MCP` 명세에서 금지하는 방식이다.

`MCP Server`는 자신을 대상으로 발급된 토큰만 수용해야 하며, `Backend API`에 접근하기 위한 자격증명은 별도로 확보해야 한다.

`Token Exchange`는 이러한 구조를 구현하기 위한 방법 중 하나다. `MCP` 자체가 `Token Exchange`를 필수적으로 요구하는 것은 아니다.

### Tool 단위 권한 위임

`MCP Server`가 다음과 같은 `Tool`을 제공한다고 가정해 보자.

| Tool             | 요구 Scope        |
|------------------|-------------------|
| `get_project`    | `projects:read`   |
| `update_project` | `projects:write`  |
| `delete_project` | `projects:delete` |

`get_project`를 실행하는 시점에 `projects:read` 권한만 가진 단기 `Access Token`을 발급받도록 설계할 수 있다.

```text
Tool 실행 요청
    |
    v
Tool 실행 권한 검증
    |
    v
Token Exchange
    |
    v
최소 권한의 단기 Access Token 발급
    |
    v
Backend API 호출
```

이는 필요한 시점에 필요한 권한만 발급하는 `JIT Credentials(Just-in-Time Credentials)`와도 연결된다.

물론 `OAuth Scope` 검증만으로 모든 비즈니스 인가가 해결되는 것은 아니다. 실제 리소스 소유권, 사용자 권한, 조직 및 테넌트 정책도 함께 검증해야 한다.

데이터 삭제와 같이 민감한 작업이라면 `Human-in-the-Loop`를 통한 사용자 승인도 별도로 고려할 필요가 있다.

## 마치며

`OAuth 2.0 Token Exchange`를 살펴보면서 기존 토큰을 새로운 토큰으로 교환하는 것보다, 어떤 근거로 어떤 권한을 가진 토큰을 발급할 것인지 결정하는 과정이 더 중요하다는 생각이 들었다.

`RFC 8693`은 토큰 교환을 위한 프로토콜과 위임 관계를 표현하는 방법을 정의하지만, 최소 권한 원칙이나 권한 상승 방지, 연쇄적인 권한 회수까지 자동으로 보장하지는 않는다.

결국 이러한 요구사항을 충족하기 위한 신뢰 관계와 인가 정책은 시스템에서 별도로 설계해야 한다.

**누구의 권한을, 누가, 어떤 대상으로, 어느 범위까지 위임받을 수 있는가?**

## 참고 자료

- [RFC 6749 — The OAuth 2.0 Authorization Framework](https://www.rfc-editor.org/rfc/rfc6749)
- [RFC 8693 — OAuth 2.0 Token Exchange](https://www.rfc-editor.org/rfc/rfc8693)
- [RFC 8707 — Resource Indicators for OAuth 2.0](https://www.rfc-editor.org/rfc/rfc8707)
- [RFC 9068 — JWT Profile for OAuth 2.0 Access Tokens](https://www.rfc-editor.org/rfc/rfc9068)
- [RFC 9700 — Best Current Practice for OAuth 2.0 Security](https://www.rfc-editor.org/rfc/rfc9700)
- [RFC 7009 — OAuth 2.0 Token Revocation](https://www.rfc-editor.org/rfc/rfc7009)
- [RFC 7662 — OAuth 2.0 Token Introspection](https://www.rfc-editor.org/rfc/rfc7662)
- [Microsoft Identity Platform and OAuth 2.0 On-Behalf-Of Flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-on-behalf-of-flow)
- [MCP Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
- [MCP Security Best Practices](https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices)
