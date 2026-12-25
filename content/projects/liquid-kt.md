+++
date = 2026-12-25T19:00:00+09:00
title = "liquid-kt 소개 — Kotlin과 Java에서 Liquid 템플릿 렌더링하기"
authors = ["Ji-Hoon Kim"]
+++

## 들어가며

주문 확인 메일에서 안내 문구는 바뀌어도, 주문 데이터에서 상품명과 수량을 가져오는 코드는 그대로 쓰고 싶을 때가 있다.

템플릿을 쓰면 애플리케이션은 데이터를 준비하고, 템플릿은 그 데이터를 어떤 문구와 구조로 보여줄지 정할 수 있다.

`liquid-kt`는 Kotlin과 Java 애플리케이션에서 Liquid 템플릿을 렌더링하는 JVM 라이브러리다.

이미 메일이나 문서에 Liquid를 쓰고 있다면, JVM 애플리케이션에서도 익숙한 템플릿 문법을 이어서 쓸 수 있다.

JDK 17을 대상으로 빌드하며, `{{ ... }}`로 값을 출력하고 `{% ... %}`로 반복이나 조건 분기를 작성할 수 있다.

필터를 연결해 문자열을 변환하거나 날짜 형식을 지정할 수도 있다.

## 주문 내역을 HTML로 렌더링하기

Gradle 프로젝트의 `build.gradle.kts`에서 Maven Central을 사용하도록 설정하고 의존성을 추가해보자.

```kotlin
repositories {
    mavenCentral()
}

dependencies {
    implementation("com.m0n5t3r.boss:liquid-kt:0.1.0")
}
```

`LiquidTemplate.compile()`로 템플릿을 파싱한 뒤, `render()`에 데이터 맵을 넘긴다.

주문마다 바뀌는 것은 데이터이므로 같은 템플릿을 한 번 파싱해 여러 주문에 재사용할 수 있다.

```kotlin
import com.m0n5t3r.boss.liquid.LiquidTemplate

fun main() {
    val template = LiquidTemplate.compile(
        """
        <h1>{{ customer | escape }}님, 주문을 확인해 주세요</h1>
        <ul>
        {%- for item in items %}
          <li>{{ item.title | escape }} × {{ item.quantity }}</li>
        {%- endfor %}
        </ul>
        """.trimIndent()
    )

    val order = mapOf(
        "customer" to "민지",
        "items" to listOf(
            mapOf("title" to "키보드 & 키캡", "quantity" to 1),
            mapOf("title" to "USB 케이블", "quantity" to 2),
        ),
    )

    println(template.render(order))
}
```

```html
<h1>민지님, 주문을 확인해 주세요</h1>
<ul>
  <li>키보드 &amp; 키캡 × 1</li>
  <li>USB 케이블 × 2</li>
</ul>
```

`for`는 상품마다 `<li>`를 만들고, `escape` 필터는 상품명의 `&`를 HTML 엔티티인 `&amp;`로 바꾼다.

Java에서도 같은 `compile()`과 `render()`를 호출하고 `Map.of()`로 데이터를 전달할 수 있다.

## 애플리케이션에서 정할 수 있는 것

예제에서는 맵을 넘겼지만, 도메인 객체를 연결할 때는 `LiquidDrop`을 구현해 템플릿에 공개할 속성을 고를 수 있다.

예를 들어 상품 객체에서 `title`과 `price`만 조회하도록 정의할 수 있다.

여러 메일에서 같은 상품 목록이나 푸터를 쓴다면 부분 템플릿으로 분리할 수 있다.

애플리케이션이 `LiquidFileSystem`을 통해 부분 템플릿을 제공하고, 본문에서는 `{% render 'footer' %}`처럼 불러온다.

상품 카드에 데이터를 넘길 때는 `with product as item`을 쓸 수 있다. 부분 템플릿에서는 전달받은 상품을 `item`으로 조회한다.

```kotlin
import com.m0n5t3r.boss.liquid.LiquidFileSystem
import com.m0n5t3r.boss.liquid.LiquidTemplate

val files = LiquidFileSystem.of(mapOf("card" to "<h2>{{ item.title | escape }}</h2>"))
val template = LiquidTemplate.compile("{% render 'card' with product as item %}")
val data = mapOf("product" to mapOf("title" to "키보드 & 키캡"))

println(template.render(data, fileSystem = files))
// <h2>키보드 &amp; 키캡</h2>
```

출력의 UTF-8 바이트 수나 렌더링 작업량에 상한이 필요할 때는 `LiquidResourceLimits`를 설정할 수 있다.

## Playground에서 예제 실행하기

`kotlin-spring-boot-playground`의 `liquid-kt` 모듈에 기능별 Kotlin 예제가 있다. 이 모듈은 JDK 25를 사용하며, `main()`이 각 예제를 순서대로 실행해 결과를
출력한다.

- [예제 모듈 README](https://github.com/bossm0n5t3r/kotlin-spring-boot-playground/tree/master/liquid-kt)
- [실행 진입점](https://github.com/bossm0n5t3r/kotlin-spring-boot-playground/blob/master/liquid-kt/src/main/kotlin/me/bossm0n5t3r/liquidkt/LiquidKtApplication.kt)

```sh
git clone https://github.com/bossm0n5t3r/kotlin-spring-boot-playground.git
cd kotlin-spring-boot-playground
./gradlew :liquid-kt:run
./gradlew :liquid-kt:test
```

- **기본 렌더링**은 `reuseCompiledTemplate()`에서 같은 템플릿을 서로 다른 데이터로 렌더링하는 흐름부터 보면
  된다. [TemplateRenderingExample.kt](https://github.com/bossm0n5t3r/kotlin-spring-boot-playground/blob/master/liquid-kt/src/main/kotlin/me/bossm0n5t3r/liquidkt/basic/TemplateRenderingExample.kt)
- **부분 템플릿**은 `renderWithItem()`에서 상품을 넘기는 방법을, `includeSharesScope()`와 `renderIsolatesScope()`에서 변수 범위의 차이를 볼 수
  있다. [PartialTemplateExample.kt](https://github.com/bossm0n5t3r/kotlin-spring-boot-playground/blob/master/liquid-kt/src/main/kotlin/me/bossm0n5t3r/liquidkt/partials/PartialTemplateExample.kt)
- **도메인 객체**를 넘길 때는 `LiquidDrop`에서 어떤 속성을 공개하는지 보면
  된다. [LiquidDropExample.kt](https://github.com/bossm0n5t3r/kotlin-spring-boot-playground/blob/master/liquid-kt/src/main/kotlin/me/bossm0n5t3r/liquidkt/drops/LiquidDropExample.kt)
- **렌더링 한도**를 설정할 때는 출력 크기와 렌더링 점수에 각각 제한을 거는 예제를 볼 수
  있다. [ResourceLimitExample.kt](https://github.com/bossm0n5t3r/kotlin-spring-boot-playground/blob/master/liquid-kt/src/main/kotlin/me/bossm0n5t3r/liquidkt/limits/ResourceLimitExample.kt)

## Liquid 호환성을 확인하는 방법

템플릿을 옮겨 쓸 때는 문법만큼 세부 동작도 중요하다.

예를 들어 Liquid에서는 `false`와 `nil`만 거짓이고, `0`과 빈 문자열은 참이다.

이런 차이는 조건문을 통과하는지, 최종 결과에 어떤 문구가 들어가는지를 바꾼다.

`liquid-kt`는 Ruby Liquid 5.14의 `strict2` 동작을 기준으로 [Shopify의 liquid-spec](https://github.com/Shopify/liquid-spec)을 실행한다.

저장소의 로컬 검사 기록에서는 필수 동작 검사 2,510건과 필수 파서 오류 검사 1,905건이 통과했다.

README에 기록된 전체 `all` 검사에서는 빈 블록 3건과 `assign` 1건이 spec의 기대값과 달랐다.

이 네 사례에서 spec은 오류 문구가 숨겨지기를 기대하지만, Ruby Liquid 5.14의 `strict2`와 `liquid-kt`는 모두 오류 문구를 출력한다.

Shopify 스토어 전용 태그, 객체, 필터는 검증 범위에서 제외되어 있다.

프로젝트는 MIT 라이선스로 공개되어 있다.

더 많은 Kotlin·Java 예제와 호환성 검사 실행 방법은 저장소에서 확인할 수 있다.

- [GitHub에서 liquid-kt 살펴보기](https://github.com/bossm0n5t3r/liquid-kt)
