+++
date = 2026-12-13T15:00:00+09:00
title = "macOS에서 sudo에 Touch ID 설정하기 — Rust CLI로 켜고 끄는 방법"
authors = ["Ji-Hoon Kim"]
tags = ["macOS", "sudo", "Touch ID", "Rust", "CLI"]
presentation = false
+++

## 들어가며

Mac 잠금을 풀 때는 키보드에 손가락을 올리면 되는데, 터미널에서 `sudo`를 쓸 때도 그렇게 할 수 있을까?

[Use Touch ID for sudo in macOS Terminal](https://dev.to/pierrejanineh/use-touch-id-for-sudo-in-macos-terminal-2j87)을
읽다가 방법을 찾았다.

이 글에서는 `/etc/pam.d/sudo`를 직접 수정하지만, macOS Sonoma부터는 별도의 설정 파일을 사용할 수 있다.

이 방식을 개인용 Rust CLI인 `zc`에 추가했다.

```bash
# Touch ID 인증 켜기
zc touch-id-for-sudo enable

# Touch ID 인증 끄기
zc touch-id-for-sudo disable
```

## macOS가 준비해 둔 설정 파일

터미널에서 다음 명령으로 `sudo`의 인증 설정을 확인할 수 있다.

```bash
cat /etc/pam.d/sudo
```

내 Mac에서 눈에 들어온 건 맨 위쪽의 이 한 줄이었다.

```text
auth       include        sudo_local
```

PAM은 macOS에서 어떤 방식으로 사용자를 인증할지 정하는 시스템이다.

위 설정은 `sudo`가 인증할 때 `sudo_local`의 규칙도 읽어 들이라는 뜻이다.

[Apple의 macOS Sonoma 변경 사항](https://support.apple.com/en-gb/109030)에 따르면 `/etc/pam.d/sudo_local`에 Touch ID 설정을 두면 시스템
업데이트 이후에도 설정이 유지된다.

Apple은 같은 디렉터리에 예시 파일도 제공한다.

```bash
cat /etc/pam.d/sudo_local.template
```

템플릿의 마지막 줄에는 Touch ID 인증 모듈인 `pam_tid.so`를 사용하는 규칙이 주석 처리돼 있다.

```diff
-#auth       sufficient     pam_tid.so
+auth       sufficient     pam_tid.so
```

Touch ID 인증에 성공하면 비밀번호를 입력하지 않아도 되고, Touch ID를 사용할 수 없다면 기존 비밀번호 인증을 사용할 수 있다.

처음 활성화할 때는 템플릿을 바탕으로 `/etc/pam.d/sudo_local`을 만들고, 비활성화할 때는 다시 주석을 붙이면 된다.

## Rust로 구현하면서 정한 두 가지 기준

### 멱등성: 같은 명령을 반복해도 상태는 같다

처음에는 인자 없이 실행하면 활성화하는 방식도 생각했다.

하지만 인증 설정을 바꾸는 명령이라서 `enable`과 `disable` 중 하나를 꼭 입력하도록 했다.

`clap`의 `ValueEnum`을 사용하면 허용할 값을 enum으로 정의할 수 있다.

```rust
#[derive(Debug, Clone, Copy, ValueEnum, Eq, PartialEq)]
pub enum Toggle {
    Enable,
    Disable,
}
```

현재 상태가 이미 원하는 상태라면 파일을 다시 쓰거나 관리자 권한을 요청할 이유가 없다.

그래서 설정을 계산하는 함수는 `Result<Option<String>>`을 반환한다.

| 현재 sudo_local 상태  | enable                     | disable     |
|-----------------------|----------------------------|-------------|
| 파일 없음             | 템플릿에서 생성하고 활성화 | 그대로 유지 |
| Apple 기본 템플릿     | 주석 해제                  | 그대로 유지 |
| Touch ID 활성화       | 그대로 유지                | 주석 복원   |
| 사용자 정의 내용 포함 | 오류 반환                  | 오류 반환   |

변경할 내용이 있으면 `Ok(Some(content))`, 변경할 필요가 없으면 `Ok(None)`, 지원 범위를 벗어나면 `Err`를 반환한다.

덕분에 파일 저장 함수는 실제로 변경이 필요한 경우에만 호출된다.

### 기존 인증 규칙은 건드리지 않는다

예전에 블로그 글을 따라 `/etc/pam.d/sudo`에 직접 Touch ID 규칙을 추가한 Mac을 생각해 보자.

이 상태에서 `sudo_local`의 규칙만 주석 처리하면 어떻게 될까? 화면에는 비활성화됐다고 나오는데 실제로는 계속 지문을 요청할 수 있다.

그래서 `zc`는 `sudo_local`을 불러오는 설정이 있는지 확인하고, `sudo`에 활성화된 `pam_tid.so` 규칙이 직접 있으면 오류를 반환한다.

기존 `sudo_local`도 Apple 템플릿과 그 템플릿에서 Touch ID를 켠 형태만 지원한다. 직접 추가한 주석이나 공백 차이도 사용자 정의 설정으로 판단할 수 있다.

저장할 때는 `lockf`로 동시 실행을 제어하고, 임시 파일을 이용해 기존 파일의 권한과 소유권을 유지한 채 교체한다. 교체 직전에는 처음 읽은 내용과 다시 비교해 그사이에 변경된 내용을 덮어쓸 가능성을 줄였다.

## 직접 실행해 보기

macOS Sonoma 이상을 사용하고 Touch ID에 지문을 등록한 Mac이라면 실행해 볼 수 있다. Rust와 Cargo가 설치돼 있다면 다음 명령을 실행한다.

```bash
git clone https://github.com/bossm0n5t3r/tools.git
cd tools/zc
cargo run --locked -- touch-id-for-sudo enable
```

처음 설정을 저장할 때는 관리자 인증이 필요하다.

내 경우에는 Ghostty에서 실행하자 macOS가 Ghostty에 컴퓨터를 관리할 권한을 허용할지 물었다.

### 설정했는데 Touch ID 창이 뜨지 않는다면

방금 설정을 저장하면서 `sudo` 인증을 마쳤다면 인증 기록이 남아 있을 수 있다. 이럴 때는 다음 두 명령으로 새 인증 요청을 확인할 수 있다.

```bash
sudo -k
sudo -v
```

`sudo -k`는 현재 인증 기록을 무효화하고, `sudo -v`는 별도의 작업을 실행하지 않고 인증을 요청한다. 여기서 Touch ID 창이 뜨고 지문 인증이 완료되는지 확인한다.

Touch ID 인증을 다시 비활성화하려면 같은 디렉터리에서 아래 명령을 실행한다.

```bash
cargo run --locked -- touch-id-for-sudo disable
```

다시 `sudo -k`와 `sudo -v`를 실행하면 비밀번호 인증으로 돌아왔는지 확인할 수 있다.

## 마무리

이번 작업에서 가장 오래 고민한 건 주석 한 글자를 지우는 코드보다 언제 파일을 그대로 둬야 하는지였다.

개인용 도구의 지원 범위를 Apple 기본 템플릿으로 좁히고 나니, 다음에 새 Mac을 설정할 때 기억할 건 `zc touch-id-for-sudo enable` 한 줄이면 됐다.

## References

- [GitHub에서 구현과 테스트 보기](https://github.com/bossm0n5t3r/tools/blob/master/zc/src/commands/touch_id_for_sudo.rs)
- [Use Touch ID for sudo in macOS Terminal](https://dev.to/pierrejanineh/use-touch-id-for-sudo-in-macos-terminal-2j87)
