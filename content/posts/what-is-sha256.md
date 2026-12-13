+++
date = 2026-12-13T21:00:00+09:00
title = "SHA-256이란? 해시 함수의 원리와 Git의 객체 ID"
authors = ["Ji-Hoon Kim"]
tags = ["SHA-256", "SHA-2", "SHA-3", "Git", "GitHub"]
+++

## 들어가며

[양자내성암호를 공부하는 프로젝트](https://github.com/bossm0n5t3r/pqc-playground)에서 SHA-3를 구현하던 중, GitHub에서 저장소를 만들 때 SHA-256을 선택할 수
있다는 걸 알게 됐다.

내가 구현하던 SHA3-256과 SHA-256은 어떻게 다를까? SHA-256 저장소에서는 파일의 해시값이 곧 Git의 객체 ID일까?

짧은 문자열 `abc`로 확인해 봤다.

## SHA-256에서 256은 무엇을 뜻할까?

SHA-256은 SHA-2 계열의 암호학적 해시 함수다. 빈 파일이든 몇 기가바이트짜리 파일이든 해시값의 길이는 항상 256비트(32바이트)다. 16진수로 쓰면 64자리다.

`abc`와 첫 글자만 대문자로 바꾼 `Abc`의 해시값을 비교해 봤다. 줄바꿈이 들어가지 않도록 `printf`를 사용했다.

```bash
printf 'abc' | shasum -a 256
# ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  -

printf 'Abc' | shasum -a 256
# 06d90109c8cce34ec0c776950465421e176f08b831a938b3c6e76cb7bee8790b  -
```

ASCII에서 `a`는 `01100001`, `A`는 `01000001`이다. 입력은 한 비트만 바뀌었는데 해시값은 256비트 중 131비트가 달라졌다.

두 해시값을 XOR한 뒤 1의 개수를 세면 이 차이를 확인할 수 있다.

```python
from hashlib import sha256

a = int.from_bytes(sha256(b"abc").digest(), "big")
b = int.from_bytes(sha256(b"Abc").digest(), "big")

print((a ^ b).bit_count())
# 131
```

이처럼 입력 한 비트가 바뀌면 출력 비트의 절반가량이 달라지는 경향을 **눈사태 효과**(avalanche effect)라고 한다.

다만 눈사태 효과만으로 암호학적 안전성이 보장되지는 않는다.

### 해시값으로 무엇을 확인할 수 있을까?

같은 입력은 언제나 같은 해시값을 낸다. 그래서 내려받은 파일의 SHA-256 해시값을 배포자가 공개한 값과 비교해 파일의 무결성을 확인할 수 있다.

이때 비교할 값은 신뢰할 수 있는 경로로 받아야 한다. 누군가 파일과 해시값을 함께 바꿨다면 둘을 비교해도 변조를 알아낼 수 없다.

서로 다른 입력이 같은 해시값을 내는 **충돌**도 존재한다. 가능한 해시값은 `2^256`개인데 입력의 가짓수는 그보다 많기 때문이다. 암호학적 해시 함수에서는 다음 세 가지가 계산상 어려워야 한다.

| 성질           | 계산하기 어려워야 하는 일                  |
|----------------|--------------------------------------------|
| 역상 저항성    | 주어진 해시값을 출력하는 입력 찾기         |
| 제2역상 저항성 | 주어진 입력과 해시값이 같은 다른 입력 찾기 |
| 충돌 저항성    | 해시값이 같은 서로 다른 입력 한 쌍 찾기    |

이상적인 256비트 해시 함수에서 충돌 한 쌍을 찾는 데 필요한 계산량은 [생일 문제](https://en.wikipedia.org/wiki/Birthday_problem)의 원리에 따라 `2^128`번 정도다.

서로 다른 입력의 해시값을 비교할 때, 이전에 계산한 값 중 하나와만 일치해도 충돌이기 때문이다.

## SHA-256은 어떻게 계산할까?

[NIST FIPS 180-4](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)에 따라 `abc`가 256비트 해시값이 되는 과정을 살펴보자.

### 1. 입력을 512비트 블록에 맞춘다

먼저 입력 끝에 비트 `1`을 붙인다. 마지막 64비트에는 원래 입력의 비트 수를 기록하고, 그 사이를 `0`으로 채운다. 이 과정을 패딩이라고 한다.

`abc`는 24비트라서 패딩을 더해도 한 블록에 들어간다.

```text
61 62 63  |  80 00 … 00  |  00 00 00 00 00 00 00 18
   abc    |     패딩     |  원래 길이 (64비트 필드)
```

`0x80`은 처음 붙인 `1`과 뒤따르는 `0` 일곱 개를 합친 값이다. 맨 끝의 `0x18`은 10진수로 24다.

입력이 56바이트(448비트)라면 한 블록에 64비트만 남는다. 길이를 기록할 공간은 있지만 `1`을 붙일 자리가 없어 두 번째 블록이 필요하다.

### 2. 각 블록을 64라운드에 걸쳐 처리한다

512비트 블록을 32비트씩 나누면 단어 16개가 된다. 위 예제의 첫 단어는 `0x61626380`이다. 이 16개를 비트 회전, 시프트, XOR, 덧셈으로 64개까지 늘린다. 이렇게 준비한 단어들을 **메시지
스케줄**이라고 한다.

각 블록을 처리할 때는 현재 해시 상태를 32비트 작업 변수 여덟 개에 복사한다. 첫 블록에서는 표준에 정해진 초깃값을 쓴다. 라운드마다 메시지 스케줄의 단어 하나와 라운드 상수를 사용해 작업 변수를 갱신한다.

### 3. 여덟 개의 상태 값을 이어 붙인다

64라운드가 끝나면 각 작업 변수의 값을 블록 처리 전의 대응하는 상태 값에 더하고 하위 32비트만 남긴다. 다음 블록이 있으면 이 상태에서 계산을 이어 간다.

마지막 블록까지 처리한 뒤 여덟 값을 순서대로 이어 붙이면 256비트 해시값이 완성된다. 아래는 처음에 `shasum`으로 구한 `abc`의 해시값을 32비트씩 끊어 쓴 것이다.

```text
ba7816bf 8f01cfea 414140de 5dae2223 b00361a3 96177a9c b410ff61 f20015ad
```

## SHA-256과 SHA3-256은 어떻게 다를까?

[SHA3-256](https://csrc.nist.gov/pubs/fips/202/final)도 256비트 해시값을 낸다. 두 함수에 똑같이 `abc`를 넣어 봤다.

```python
from hashlib import sha256, sha3_256

print(sha256(b"abc").hexdigest())
# ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad

print(sha3_256(b"abc").hexdigest())
# 3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532
```

길이는 같지만 값은 다르다. 두 함수가 입력을 처리하는 방식이 다르기 때문이다.

| 구분           | SHA-256            | SHA3-256        |
|----------------|--------------------|-----------------|
| 계열           | SHA-2              | SHA-3           |
| 표준           | FIPS 180-4         | FIPS 202        |
| 구조           | Merkle–Damgård     | Sponge          |
| 입력 블록 크기 | 512비트            | 1,088비트(rate) |
| 내부 상태 크기 | 256비트(체이닝 값) | 1,600비트       |
| 출력 크기      | 256비트            | 256비트         |

SHA-256은 앞에서 본 것처럼 블록마다 압축 함수를 적용해 256비트 상태를 갱신한다.

SHA3-256은 Keccak의 스펀지 구조를 사용한다. 패딩한 입력을 1,088비트씩 나눈다. 각 블록을 1,600비트 내부 상태의 앞 1,088비트와 XOR한 뒤 전체 상태에 순열을 적용한다. 모든 블록을
처리하면 내부 상태의 앞 256비트를 읽어 낸다.

## Git은 어떤 바이트를 해시할까?

Git은 처음에 객체 ID를 계산할 때 SHA-1을 사용했다. 2017년 [SHAttered](https://shattered.io/)에서 서로 다른 두 PDF 파일의 SHA-1 해시값이 같은 사례가 공개됐다. 이후
Git은 SHA-1 충돌 공격을 탐지하는 구현을 도입했고, 지금은 SHA-256 형식의 저장소도 지원한다.

Git은 파일 내용을 blob 객체에 저장한다. SHA-256 저장소에서 `abc`의 blob ID를 구해 봤다.

```bash
git rev-parse --show-object-format
# sha256

printf 'abc' | git hash-object --stdin
# c1cf6e465077930e88dc5136641d402f72a229ddd996f627d60e9639eaba35a6
```

`shasum`으로 구한 값은 `ba7816bf`로 시작했는데 Git에서는 `c1cf6e46`으로 시작한다.

[Git의 객체 형식](https://git-scm.com/docs/hash-function-transition)을 보면 이유를 알 수 있다. Git은 본문 앞에 객체 종류와 본문의 바이트 수를 적고, 널 바이트
(`\0`)로 헤더와 본문을 구분한다.

`abc`는 3바이트이므로 앞에 `blob 3\0`을 붙여 다시 계산해 봤다.

```bash
printf 'blob 3\0abc' | shasum -a 256
# c1cf6e465077930e88dc5136641d402f72a229ddd996f627d60e9639eaba35a6  -
```

이번에는 Git의 객체 ID와 일치한다. 파일 이름은 blob에 들어가지 않으므로 이름이 달라도 내용이 같으면 같은 blob을 가리킨다.

파일 이름과 모드, blob ID는 tree 객체에 기록된다. commit 객체에는 최상위 tree ID와 부모 커밋 ID, 작성자, 커밋 메시지 등이 들어간다.

그래서 저장소의 해시 함수를 바꾸면 파일 내용이 그대로여도 blob ID가 달라지고, 이를 참조하는 tree와 commit의 내용까지 바뀐다.

## 기존 프로젝트를 SHA-256 저장소로 옮기기

새 프로젝트라면 저장소를 만들 때 해시 형식을 지정하면 된다.

```bash
git init --object-format=sha256
```

앞으로 `git init`으로 생성할 저장소에도 SHA-256을 기본 적용하려면 전역 설정을 변경하면 된다.

```bash
git config --global init.defaultObjectFormat sha256
```

이 설정은 기존 저장소의 해시 형식을 변경하지 않는다. `git clone`으로 복제한 저장소는 원격 저장소의 해시 형식을 따른다.

[GitHub의 SHA-256 지원 안내][github-sha256]에 따르면 저장소를 만든 뒤에는 해시 형식을 바꿀 수 없다.

SHA-1 저장소와 SHA-256 저장소 사이에서는 push와 fetch도 할 수 없다. 글을 쓰는 시점에는 공개 미리보기 단계다.

[github-sha256]: https://docs.github.com/en/repositories/creating-and-managing-repositories/about-repositories#about-sha-256-repositories

내 프로젝트에는 이미 SHA-1 커밋 두 개와 작업 중인 파일 여덟 개가 있었다.

기존 저장소를 백업한 뒤 `git fast-export`로 커밋 이력을 내보내고, 새 SHA-256 저장소에서 `git fast-import`로 불러왔다.

커밋하지 않은 파일은 `rsync`로 따로 복사했다.

<details>
<summary>마이그레이션 스크립트 보기 (macOS, zsh, Git 2.56.1)</summary>

당시 사용한 절차에 백업 경로 확인과 오류 처리를 추가했다. 명령이 실패하면 서브셸이 종료되며, 이미 실행한 작업은 자동으로 되돌아가지 않는다. 다시 실행하기 전에 원본과 백업 디렉터리를 확인해야 한다.

> 당시 브랜치는 `master` 하나였고 태그, 서명된 커밋, stash, 삭제한 파일, submodule은 없었다.
> 아래 절차는 스테이징 상태와 Git이 무시하는 파일, 기존 저장소의 로컬 설정을 보존하지 않는다.

```bash
(
  set -eo pipefail

  cd ~/code

  if [ -e pqc-playground-sha1 ] || [ -L pqc-playground-sha1 ]; then
    echo "Backup path already exists." >&2
    exit 1
  fi

  mv pqc-playground pqc-playground-sha1
  git init -b master --object-format=sha256 pqc-playground
  cd pqc-playground

  backup=../pqc-playground-sha1

  # 커밋 이력을 새 객체 형식으로 다시 만든다.
  git -C "$backup" fast-export --all \
    | git fast-import --quiet

  git log --oneline

  # 작업 중인 파일을 복사하고 인덱스를 마지막 커밋에 맞춘다.
  git -C "$backup" ls-files -z --cached --others --exclude-standard \
    | rsync -a --from0 --files-from=- "$backup/" ./

  git read-tree HEAD

  # 저장소 무결성을 확인한다.
  git fsck --full

  # 비교에 사용할 임시 디렉터리를 생성한다.
  tmp_dir=$(mktemp -d)
  trap 'rm -rf -- "$tmp_dir"' EXIT

  # 커밋 이력을 비교한다.
  git -C "$backup" fast-export master > "$tmp_dir/sha1-history"
  git fast-export master > "$tmp_dir/sha256-history"

  diff "$tmp_dir/sha1-history" "$tmp_dir/sha256-history"

  # 작업 상태를 비교한다.
  git -C "$backup" status --short > "$tmp_dir/sha1-status"
  git status --short > "$tmp_dir/sha256-status"

  diff "$tmp_dir/sha1-status" "$tmp_dir/sha256-status"
)
```

기존 저장소 안에서 스크립트를 실행했다면 서브셸이 종료된 뒤에도 현재 셸은 백업 디렉터리에 남는다. 마이그레이션이 끝나면 새 저장소로 이동해 객체 형식을 확인한다.

```bash
cd ~/code
cd pqc-playground
git rev-parse --show-object-format
# sha256
```

</details>

처음에는 백업 경로를 잘못 적어 새 저장소에 파일만 있고 커밋 이력이 비어 있었다. 경로를 바로잡고 다시 옮기니 Keccak 구현 커밋의 짧은 ID가 `1631f52`에서 `dcdddfb`로 바뀌었다.

두 저장소에서 내보낸 커밋 이력과 `git status --short` 결과는 각각 일치했다. 작업 중인 파일은 상태만으로 내용까지 같은지 알 수 없어 직접 비교했다.

마지막으로 GitHub에 SHA-256 형식의 빈 저장소를 만들고 `master`를 푸시했다. 커밋하지 않은 파일은 로컬에만 남으므로 백업을 정리하기 전에 따로 보관해야 한다.

### Fork가 40자리를 요구한 이유

푸시를 마치고 Mac에서 Fork 2.72.0으로 저장소를 열자 오류가 났다.

```text
parse oid in '.../.git/refs/heads/master'
OID length must be 40
```

Fork가 기대한 객체 ID(OID)의 길이는 SHA-1 기준인 16진수 40자리였다. 실제로 `master`가 가리키는 커밋 ID는 64자리였다.

```bash
git rev-parse refs/heads/master | awk '{ print length($0) }'
# 64
```

Git CLI에서는 커밋을 읽을 수 있었고 `git fsck --full`도 통과했다. 이 프로젝트에서는 Git CLI를 쓰기로 했다.

팀 저장소를 옮길 때는 GUI 클라이언트와 CI/CD, 자동화 스크립트가 SHA-256 저장소를 지원하는지 먼저 확인해야겠다.

## 마치며

| 입력 바이트열 | SHA-256 앞 8자리 |
|---------------|------------------|
| `abc`         | `ba7816bf`       |
| `Abc`         | `06d90109`       |
| `blob 3\0abc` | `c1cf6e46`       |

세 값 모두 SHA-256으로 계산했다. 첫 글자의 대소문자를 바꿨을 때도, Git이 붙이는 `blob 3\0`을 앞에 더했을 때도 결과가 달라졌다.

해시값을 비교할 때는 어떤 알고리즘을 썼는지와 함께 실제로 어떤 바이트를 해시했는지도 확인해야 한다.
