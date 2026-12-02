# 크랙 방 제목 표시

크랙 채팅 화면 상단과 브라우저 탭에 내가 붙인 방 이름을 표시하는 Tampermonkey 스크립트입니다. 위시 RP Manager를 함께 사용하면 **백업 불러오기 → RP 채팅방** 목록과 미리보기 드롭다운에서도 방 이름으로 회차를 구분할 수 있습니다.

**[Tampermonkey로 설치](https://raw.githubusercontent.com/smallsetupsforc/sessionnamechanger_forcrack/main/crack-room-title.user.js)** · **[ZIP 다운로드](https://raw.githubusercontent.com/smallsetupsforc/sessionnamechanger_forcrack/main/Crack-Room-Title.zip)**

설치 또는 업데이트 후 크랙 탭을 새로고침하세요. ZIP으로 받았다면 압축을 풀고 Tampermonkey의 파일 가져오기에서 `crack-room-title.user.js`를 선택하세요.

### 업데이트

이전에 ZIP이나 로컬 파일로 설치했다면 위 설치 링크에서 v1.1.2를 한 번 덮어 설치하세요. 이후 Tampermonkey 메뉴의 **사용자 스크립트 업데이트 확인**으로 GitHub에 올라온 새 버전을 확인할 수 있습니다.

방 이름은 크랙의 채팅 목록에서 먼저 읽습니다. 목록에 없는 방은 현재 로그인 세션으로 크랙 API에 이름을 조회하며 인증 요청의 리디렉션을 차단합니다. 이름을 확인할 수 없으면 기존 제목을 유지합니다. 변경 범위는 화면 표시이며, 위시 백업 목록 연동은 RP Manager 0.17.97의 화면 구조를 기준으로 합니다.
