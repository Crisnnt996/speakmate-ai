# Kiến trúc và thiết kế

## 1. Tổng quan

SpeakMate là **modular monolith**: một backend, một cơ sở dữ liệu, chia module theo nghiệp vụ. Với nhóm 2 đến 4 người và lượng dùng nhỏ, microservices chỉ thêm việc triển khai mà chưa giải quyết vấn đề nào.

```mermaid
flowchart TB
  subgraph Browser["Trình duyệt (React)"]
    UI[Các trang học tập]
    Avatar[Avatar khớp khẩu hình]
    Speech[speechClient: nghe, đọc, chấm phát âm]
  end
  subgraph Backend["Backend (Express, TypeScript)"]
    API[Routes và middleware]
    Orchestrator[ConversationService<br/>điều phối hội thoại và công cụ]
    Learning[Report, Review, Progress]
    Ports{{Ports: AIProvider, ImageProvider,<br/>VideoProvider, SpeechTokenProvider}}
  end
  DB[(PostgreSQL)]
  UI --> API
  Speech -- "token ngắn hạn" --> API
  Speech <-- "âm thanh qua WebSocket" --> Azure[Azure Speech]
  Speech --> Avatar
  API --> Orchestrator --> Ports
  API --> Learning
  Orchestrator --> DB
  Learning --> DB
  Ports --> Gemini[Gemini]
  Ports --> Wiki[Wikipedia và Commons]
  Ports --> YouTube[YouTube Data API]
  Ports --> AzureToken[Azure cấp token]
```

| Thư mục backend | Trách nhiệm |
|---|---|
| `src/modules` | Nghiệp vụ: auth, conversation, attachments, reviews, pronunciation, progress, speech, topics |
| `src/domain/ports` | Giao diện mà nghiệp vụ cần, không biết nhà cung cấp nào |
| `src/providers` | Adapter cho Gemini, Azure, Wikipedia, YouTube |
| `src/middlewares`, `src/common` | Xác thực, giới hạn tần suất, lỗi, kiểm tra dữ liệu |
| `src/server.ts` | Nơi duy nhất ghép adapter vào ứng dụng |

## 2. Một lượt hội thoại

```mermaid
sequenceDiagram
  actor L as Người học
  participant B as Trình duyệt
  participant Z as Azure Speech
  participant S as Backend
  participant G as Gemini
  participant M as Wikipedia, YouTube
  L->>B: Nói
  B->>Z: Âm thanh trực tiếp
  Z-->>B: Văn bản tạm, văn bản cuối, điểm phát âm từng từ
  B->>S: POST /sessions/:id/messages (clientTurnId)
  S->>S: Kiểm tra quyền, trạng thái, lượt trùng
  S->>G: Quy tắc, ngữ cảnh, danh sách công cụ
  G-->>S: reply, show_images, propose_video
  S->>S: Kiểm tra từng tham số, lọc góp ý không có căn cứ
  S->>M: Tìm ảnh, hoặc video đã được đồng ý
  S-->>B: Tin nhắn, góp ý theo chế độ, ảnh, thông báo
  B->>Z: Tạo giọng đọc
  Z-->>B: Âm thanh và mốc khẩu hình
  B-->>L: Avatar nói, rồi tự mở micro
```

**Công cụ AI được gọi (Tool Calling).** AI chỉ đề nghị; backend quyết định có thực hiện hay không.

| Công cụ | Việc backend làm |
|---|---|
| `reply` | Bắt buộc. Thiếu thì hỏi lại một lần, chỉ cho phép công cụ này |
| `show_images` | Tra đúng bài Wikipedia theo tên, tối đa 3 ảnh, kèm tác giả và giấy phép |
| `propose_video` | Chỉ lưu đề xuất, **chưa tìm** |
| `record_video_answer` | Chỉ có mặt ngay sau khi đề xuất. `AGREES` thì tìm trên YouTube |

`reply` cũng là một công cụ vì khi thử, kết hợp đầu ra có cấu trúc với công cụ khiến model bỏ qua công cụ.

## 3. Quyết định kỹ thuật

### Speech-to-Speech hay STT → LLM → TTS

| Tiêu chí | Speech-to-Speech | STT → LLM → TTS (đã chọn) |
|---|---|---|
| Độ trễ | Thường thấp hơn vì không phải chờ từng bước. Nhóm chưa đo | Đo được: xem mục 6 |
| Sắc thái giọng nói | Giữ được ngữ điệu, ngắt lời tự nhiên | Mất ngữ điệu khi đổi sang chữ |
| Chấm phát âm từng âm | Tài liệu các API đã xem không nêu điểm âm vị, nên vẫn cần thêm dịch vụ chấm | Có sẵn trong cùng lượt nhận dạng |
| Kiểm soát nội dung | Khó lọc trước khi phát ra tiếng | Kiểm tra được văn bản, góp ý và công cụ trước khi đọc |
| Thay nhà cung cấp | Gắn chặt với một API | Thay riêng từng phần |
| Giá niêm yết | Gemini Live 0,005 USD/phút vào, 0,018 USD/phút ra; OpenAI gpt-realtime-2.1 32/64 USD mỗi 1 triệu token âm thanh | Azure STT 1 USD/giờ, TTS 15 USD/1 triệu ký tự; Gemini Flash-Lite 0,30/2,50 USD mỗi 1 triệu token |

Nhóm chọn pipeline vì sản phẩm cần sửa lỗi có căn cứ và chấm phát âm, chấp nhận trễ hơn vài giây.

### WebRTC hay WebSocket

| | WebRTC | WebSocket |
|---|---|---|
| Đường truyền | Thường qua UDP, chịu được mất gói | TCP, đến đủ và đúng thứ tự |
| Có sẵn | Khử vang, điều chỉnh theo mạng, mã hóa | Kênh dữ liệu hai chiều đơn giản |
| Hợp với | Trình duyệt nói trực tiếp với model S2S, gọi video | Gửi âm thanh tới dịch vụ nhận dạng, kết nối giữa máy chủ |

SpeakMate dùng **WebSocket** thông qua Azure Speech SDK để gửi âm thanh từ trình duyệt thẳng tới Azure. Micro vẫn lấy bằng `getUserMedia`, có khử vang. Backend chỉ cần HTTP. Nếu chuyển sang S2S hoặc thêm cuộc gọi video, WebRTC là hướng phù hợp hơn.

### Avatar

| Phương án | Khẩu hình | Chi phí | Đánh giá |
|---|---|---|---|
| **SVG 2D và viseme của Azure (đã chọn)** | Khớp theo 22 nhóm âm | Không thêm phí, dữ liệu đi kèm TTS | Phù hợp MVP, nhẹ, chạy trên điện thoại |
| Azure real-time avatar | Người thật | 0,50 USD/phút, không có ở gói F0 | Nâng cao |
| Simli, HeyGen LiveAvatar | Người thật | Khoảng 0,01 và 0,09 đến 0,18 USD/phút | Nâng cao, thêm nhà cung cấp và luồng video |

Avatar chân thực cần thêm luồng video và thời gian khởi tạo, nên thuộc phạm vi nâng cao.

## 4. SOLID và mẫu thiết kế

| Nguyên lý | Áp dụng |
|---|---|
| Single Responsibility | `ConversationService` điều phối; `prompt.ts` viết quy tắc cho AI; `conversation.tools.ts` kiểm tra lệnh; `ReportGenerator` viết báo cáo |
| Open/Closed | Thêm chế độ sửa lỗi hay hội thoại là thêm một mục trong `feedbackGuide`, `modeGuide` |
| Liskov Substitution | Test thay Gemini bằng `FakeAI` mà không sửa nghiệp vụ |
| Interface Segregation | Bốn port nhỏ thay vì một giao diện "AI" lớn |
| Dependency Inversion | Nghiệp vụ phụ thuộc `AIProvider`, không phụ thuộc Gemini. Chỉ `server.ts` biết lớp cụ thể |

| Mẫu | Vấn đề được giải quyết |
|---|---|
| Adapter | Mỗi dịch vụ ngoài có định dạng riêng, được đổi về một dạng chung |
| Strategy | Ba chế độ sửa lỗi và ba chế độ hội thoại thay nhau lúc chạy |
| Dependency Injection | Ghép thành phần ở một nơi, dễ thay và dễ kiểm thử |

Nhóm **không** dùng Repository riêng vì Prisma đã đóng vai trò đó, không dùng Factory hay Event Bus vì chưa có vấn đề cần tới.

**Thay nhà cung cấp AI:** viết một lớp cài đặt `AIProvider` (hai hàm `callTools`, `generateObject`), rồi đổi một dòng trong `server.ts`.

## 5. Dữ liệu và API

```mermaid
erDiagram
  User ||--|| LearnerProfile : "có"
  User ||--o{ AuthSession : "đăng nhập"
  User ||--o{ ConversationSession : "tham gia"
  User ||--o{ Attachment : "tải lên"
  User ||--o{ PronunciationAttempt : "luyện"
  User ||--o{ ReviewItem : "ôn"
  ConversationSession ||--o{ Message : "gồm"
  ConversationSession ||--o| SessionReport : "báo cáo"
  Message ||--o{ Feedback : "góp ý"
  Message ||--o{ MediaItem : "ảnh, video"
  Message ||--o| VideoProposal : "đề xuất"
  ReviewItem ||--o{ ReviewAttempt : "lần ôn"
```

Mọi đường dẫn bắt đầu bằng `/api/v1`. Trừ đăng ký, đăng nhập, đăng xuất và danh sách chủ đề, tất cả đều cần đăng nhập.

| Phương thức | Đường dẫn | Công dụng |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | Tài khoản |
| GET, DELETE | `/users/me` | Xem, xóa tài khoản và mọi dữ liệu |
| PATCH | `/users/me/profile` | Trình độ, mục tiêu, giọng, tốc độ |
| GET | `/topics` | 8 chủ đề |
| POST, GET | `/sessions` | Bắt đầu, liệt kê buổi nói |
| GET, DELETE | `/sessions/:id` | Xem, xóa |
| POST | `/sessions/:id/messages` | Gửi một lượt |
| POST | `/sessions/:id/video-answer` | Đồng ý hoặc từ chối video |
| POST, GET | `/sessions/:id/end`, `/sessions/:id/report` | Kết thúc, xem báo cáo |
| POST, GET | `/attachments`, `/attachments/:id` | Tệp của người học |
| POST | `/speech/token` | Token Azure ngắn hạn |
| POST | `/pronunciation/attempts` | Lưu điểm Azure đã chấm |
| GET, POST | `/reviews`, `/reviews/:id/answer` | Ôn tập |
| GET | `/progress` | Tiến bộ |

Lỗi luôn có cùng dạng, `retryable` cho giao diện biết có nên hiện nút thử lại:

```json
{ "error": { "code": "AI_TIMEOUT", "message": "…", "retryable": true, "requestId": "…" } }
```

**Trạng thái phiên:** `ACTIVE` → `COMPLETED`. Chỉ phiên `ACTIVE` nhận lượt mới. Mỗi lượt có `clientTurnId`, nên gửi lại khi mất mạng không tạo tin trùng. Lượt chỉ được lưu sau khi AI trả lời thành công.

**Ngữ cảnh gửi cho AI:** quy tắc, vai, trình độ, mục tiêu, tối đa 5 điểm yếu của các buổi trước, tên và mô tả ảnh hoặc video đang hiện, 24 tin nhắn gần nhất, và ảnh tải lên mới nhất.

## 6. Độ trễ, chi phí, khả năng mở rộng

Đo ngày 30/12/2026 tại Việt Nam, Azure vùng East Asia, 8 lượt liên tiếp:

| Bước | Trung vị | Khoảng |
|---|---|---|
| Gemini trả lời | 1,5 giây | 0,7 đến 9,0 giây |
| Azure tạo giọng đọc | 0,46 giây | 0,34 đến 0,89 giây |
| Tìm ảnh Wikipedia (2 lần đo) | | 0,33 và 0,52 giây |
| Im lặng trước khi kết thúc lượt nói | | Khoảng 2 giây, chủ ý để người học kịp nghĩ |

Mẫu nhỏ nên chỉ cho biết độ lớn. Các lượt 9 giây xảy ra khi model đang quá tải; hệ thống thử lại và chuyển sang model dự phòng.

**Ước tính chi phí một buổi 10 phút** theo giá niêm yết, giả định 20 lượt, micro mở 6 phút, AI nói 1.600 ký tự:

| Phần | Cách tính | USD |
|---|---|---|
| Nhận dạng và chấm phát âm | 0,1 giờ × (1,00 + 0,30) | 0,130 |
| Giọng đọc | 1.600 ký tự × 15/1.000.000 | 0,024 |
| Gemini | 26.000 token vào, 2.400 token ra, cộng báo cáo | Khoảng 0,02 |
| **Tổng** | | **Khoảng 0,17** |

Khi phát triển, nhóm dùng gói miễn phí: Azure F0 có 5 giờ âm thanh và 500.000 ký tự mỗi tháng, chỉ 1 luồng nhận dạng cùng lúc. YouTube cho 100 lượt tìm mỗi ngày.

**Mở rộng.** Backend không giữ âm thanh, trạng thái nằm trong PostgreSQL. Hai thứ còn trong bộ nhớ là khóa chống xử lý hai lượt cùng lúc và bộ đếm giới hạn tần suất. Khi chạy nhiều tiến trình, cần chuyển hai thứ này sang Redis hoặc PostgreSQL, nâng Azure lên S0, và đưa tệp ra kho lưu trữ riêng.

## 7. Lỗi, bảo mật, quyền riêng tư

| Sự cố | Cách xử lý |
|---|---|
| Micro bị chặn hoặc không có | Thông báo cách mở, vẫn gõ được |
| Không nghe thấy gì trong 12 giây | Tắt micro, mời bấm lại |
| Mất mạng, hết giờ | Giữ câu vừa nói, có nút thử lại |
| Gemini quá tải, hết hạn mức hoặc treo | Mỗi lần gọi tối đa 14 giây, thử lại tối đa 3 lần, luân phiên model dự phòng, tổng 30 giây |
| Không tìm được ảnh hoặc video | Hội thoại vẫn tiếp tục, có thông báo riêng |
| Báo cáo lỗi | Phiên vẫn kết thúc, viết lại sau |

**Bảo mật**
- API key chỉ nằm trong `backend/.env`. Trình duyệt nhận token Azure sống 10 phút.
- Mật khẩu băm bằng scrypt có muối riêng. Cookie phiên `HttpOnly`, `SameSite=Lax`; cơ sở dữ liệu chỉ lưu mã băm của token.
- Mỗi truy vấn đều kèm mã người dùng, nên không xem được dữ liệu của người khác.
- Yêu cầu thay đổi dữ liệu phải đến từ cùng địa chỉ. Có giới hạn tần suất cho đăng nhập và AI.
- Loại tệp nhận biết từ nội dung, không tin tên tệp. Địa chỉ ảnh chỉ chấp nhận tên miền Wikimedia.
- Lời người học và tệp được coi là dữ liệu, không phải mệnh lệnh cho AI. Mọi lệnh AI trả về đều được kiểm tra.

**Quyền riêng tư**
- Không lưu bản ghi âm. Bản nghe lại chỉ ở trong trình duyệt.
- Trang Hồ sơ nói rõ dữ liệu nào gửi tới Azure và Gemini. Gói miễn phí của Gemini có thể dùng nội dung để cải thiện dịch vụ, nên không nên nói thông tin nhạy cảm. Khi phục vụ người dùng thật cần chuyển sang gói trả phí.
- Xóa buổi nói hoặc xóa tài khoản sẽ xóa ngay dữ liệu liên quan trong cơ sở dữ liệu của SpeakMate.

## 8. Giới hạn hiện tại

- Chưa có đặt lại mật khẩu và xác minh email.
- Azure chấm phát âm theo giọng Mỹ (en-US). Điểm ngữ điệu chỉ có ở en-US.
- AI có thể sửa sai hoặc bỏ sót lỗi. Bộ lọc chỉ bảo đảm góp ý trích đúng lời người học.
- AI chỉ biết tiêu đề và mô tả của video, nên câu hỏi sau khi xem mang tính thảo luận.
- Phân tích biểu cảm qua camera (mức mở rộng) chưa làm.

## Nguồn tham khảo kỹ thuật

Truy cập ngày 30/12/2026.

- W3C, WebRTC: https://www.w3.org/TR/webrtc/
- Azure Speech: [chấm phát âm](https://learn.microsoft.com/azure/ai-services/speech-service/how-to-pronunciation-assessment), [viseme](https://learn.microsoft.com/azure/ai-services/speech-service/how-to-speech-synthesis-viseme), [hạn mức](https://learn.microsoft.com/azure/ai-services/speech-service/speech-services-quotas-and-limits)
- Giá Azure: https://prices.azure.com/api/retail/prices
- Gemini: [giá](https://aistudio.google.com/docs/pricing), [function calling](https://aistudio.google.com/docs/function-calling?generate-content=true)
- OpenAI: [Realtime WebRTC](https://developers.openai.com/api/docs/guides/realtime-webrtc), [giá](https://developers.openai.com/api/docs/pricing)
- YouTube Data API: [hạn mức](https://developers.google.com/youtube/v3/determine_quota_cost), [yêu cầu tối thiểu](https://developers.google.com/youtube/terms/required-minimum-functionality)
- Avatar: [Simli](https://simli.com/pricing), [LiveAvatar](https://liveavatar.com/pricing)
