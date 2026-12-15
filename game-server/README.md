# 우리 반 게임 서버 (Cloudflare)

칠판과 학생 폰이 게임 중에 정보를 주고받는 통로예요. Cloudflare Workers 무료 플랜에서 돌아가요.

- 한 반 = 한 방(Durable Object). 방 이름은 칠판이 정한 6글자 코드예요.
- 이 폴더를 고쳐서 GitHub에 올리면 Cloudflare가 알아서 다시 올려요.
- 무료 한도: 하루 요청 10만 번(폰이 보내는 메시지는 20개가 1번으로 계산), 매일 오전 9시(한국)에 다시 채워져요.

## Cloudflare 연결 (처음 한 번)
Workers & Pages → Create application → GitHub → `apps` 저장소 고르기
- 이름: `class-games`
- Root directory(폴더): `/game-server` (앞의 슬래시는 그대로 둬요)
- Build watch paths(선택): `game-server/*`
