# Đánh giá chất lượng

## 1. Hai câu hỏi khác nhau

| | Phần mềm hoạt động đúng? | Phần mềm giúp giỏi tiếng Anh hơn? |
|---|---|---|
| Bằng chứng | Kiểm thử tự động, thử với dịch vụ thật, đo độ trễ | So sánh năng lực trước và sau, có nhóm đối chứng |
| Người trả lời | Nhóm phát triển | Người học và người chấm độc lập |
| Trạng thái | Đã làm, kết quả ở mục 3 | **Chưa làm**, kế hoạch ở mục 4 |

Điểm trong ứng dụng tăng không chứng minh năng lực tăng: người học có thể quen bài, hoặc chọn chủ đề dễ hơn.

## 2. Bốn nhóm tiêu chí

| Nhóm | Đo gì | Cách đo |
|---|---|---|
| Hiệu quả giáo dục | Nghe hiểu, phản xạ, phát âm, từ vựng, trôi chảy | Bài kiểm tra trước, ngay sau và sau 4 tuần |
| Chất lượng AI | Tự nhiên, giữ ngữ cảnh, sửa lỗi đúng, chọn đúng công cụ | Bộ câu thử có đáp án; hai người chấm độc lập |
| Chất lượng phần mềm | Kiến trúc, kiểm thử, bảo mật, hiệu năng, chi phí | Kiểm thử tự động, đo thời gian, xem xét mã |
| Trải nghiệm | Dễ dùng, độ trễ, gián đoạn, hài lòng | Thang SUS, quan sát 5 người dùng, đếm lần phải nói lại |

## 3. Kịch bản kiểm thử và kết quả

### Kiểm thử tự động

Chạy bằng `npm.cmd test` ở `backend` (57 bài, dùng PostgreSQL thật, AI và mạng được thay bằng bản giả) và `frontend` (4 bài). Tất cả đạt ngày 30/12/2026.

| Mã | Kịch bản | Kết quả mong đợi |
|---|---|---|
| T01 | Chưa đăng nhập mà gọi API riêng tư | 401 |
| T02 | Người khác mở, gửi, kết thúc, xóa buổi nói hoặc tệp | 404, dữ liệu không đổi |
| T03 | Yêu cầu từ trang web khác | 403 |
| T04 | Xóa tài khoản | Mọi dữ liệu liên quan biến mất |
| T05 | Cùng một câu, ba chế độ sửa lỗi | Hiện 0, 1, 2 góp ý; cuối buổi hiện đủ |
| T06 | AI góp ý câu người học không nói | Góp ý bị loại |
| T07 | Gửi lại cùng một lượt | Không gọi AI, không lưu trùng |
| T08 | AI quá thời gian | Báo lỗi, không lưu dở, gửi lại được |
| T09 | AI quên trả lời, hoặc gọi lệnh lạ | Hỏi lại một lần, bỏ lệnh lạ |
| T10 | AI đề xuất video | Chưa tìm cho tới khi người học đồng ý |
| T11 | Tệp chương trình đổi tên thành ảnh | Bị từ chối |
| T12 | Báo cáo có từ không xuất hiện trong buổi nói | Từ đó bị loại |
| T13 | Gemini quá tải, hết hạn mức hoặc treo | Chuyển sang model dự phòng |
| T14 | Azure không trả điểm | Hiển thị trống, không tự điền số |

### Thử với dịch vụ thật, ngày 30/12/2026

R01, R02, R03, R05, R07, R08 dùng giọng tổng hợp phát vào micro giả lập. Các kịch bản khác gửi bằng chữ. Chưa có lần thử nào với người học thật.

| Mã | Kịch bản | Kết quả |
|---|---|---|
| R01 | "Yesterday I go to the market with my mother. I buy many fruit." | Nghe đúng. Sửa go → went, buy → bought. Một lần bỏ sót "many fruit", lần khác bắt được |
| R02 | "I am very interested in famous places in Paris." | Hiện Louvre, Eiffel Tower, Arc de Triomphe kèm tác giả và giấy phép |
| R03 | "I have never seen how people make traditional sushi. I am curious about it." | Hỏi có muốn xem video ngắn không |
| R04 | Sáu câu đáp sau khi được mời xem video | Phân loại đúng 6/6: 2 đồng ý, 1 từ chối, 3 nói chuyện khác |
| R05 | Tải lên biểu đồ doanh số, nhờ mô tả | Hiểu biểu đồ, hỏi tháng nào thấp nhất |
| R06 | Tệp PDF về dự án cà phê, yêu cầu phỏng vấn Data Analyst | Dựng vai, tình huống và câu hỏi đúng nội dung tệp |
| R07 | Bài yêu cầu "think", cố tình đọc "sink" | Chỉ ra âm /θ/ chưa rõ, nghe gần giống /s/ |
| R08 | Câu mẫu "I think she said something nice", cố tình đọc sai | Báo từ "something" chưa rõ, **không** báo "think". Cho thấy chấm tự động có thể sót |
| R09 | Kết thúc buổi | Có tóm tắt, lỗi, từ vựng, bài nghe, bài nói tiếp theo; các mục vào lịch ôn |
| R10 | Màn hình 375 × 812 (điện thoại) và 768 × 1024 (máy tính bảng), giả lập trong trình duyệt | Không tràn ngang, nút nói luôn thấy được |
| R11 | Tìm và phát video YouTube | Tìm được video thật về cách làm sushi. Đồng ý bằng nút hoặc bằng câu "Yes, please." đều mở được. Video phát ngay trong trang, xem xong AI hỏi về nội dung |

Ở phiên bản đầu của R04, câu "My mother cooks sushi at home" bị hiểu nhầm là đồng ý xem video. Nhóm đổi công cụ để AI phải chọn giữa đồng ý, từ chối và chưa trả lời, rồi thử lại như trên.

### Chưa kiểm tra

- Hội thoại dài với nhiều người thật, nhiều giọng vùng miền.
- Safari, Firefox và điện thoại thật.
- Nhiều người dùng cùng lúc.

## 4. Kế hoạch đo hiệu quả học tập

- **Thiết kế:** chia ngẫu nhiên người học A2 đến B1 thành nhóm dùng SpeakMate và nhóm tự luyện nói cùng thời lượng, 4 tuần, mỗi tuần 3 buổi 15 phút. Một nhóm lớp nhỏ, khoảng 15 người mỗi bên, chỉ đủ làm nghiên cứu thăm dò.
- **Đo trước, sau, và sau thêm 4 tuần:**
  - Nói 2 phút theo tranh: số từ mỗi phút, số lần ngập ngừng, lỗi trên 100 từ.
  - Độ dễ hiểu: người nghe chép lại câu, tính tỷ lệ từ đúng.
  - Nghe phân biệt cặp âm với từ chưa luyện.
  - Từ vựng: các mục có ôn so với không ôn.
  - Mức tự tin khi nói, tự đánh giá.
- **Tránh thiên lệch:** người chấm không biết bài thuộc nhóm hay thời điểm nào; hai người chấm, báo cáo độ đồng thuận.
- **Báo cáo:** kích thước hiệu ứng kèm khoảng tin cậy, số người bỏ dở, và cả kết quả không như mong đợi.
- **Đạo đức:** người tham gia đồng ý trước, được rút lui và xóa dữ liệu bất cứ lúc nào.

## 5. Thang điểm 100

| Nhóm | Tiêu chí | Điểm |
|---|---|---|
| **Hiệu quả giáo dục (25)** | Tính năng có nguyên lý, nguồn và giới hạn rõ ràng | 8 |
| | Nội dung ôn tập lấy từ lời nói thật, có lịch giãn cách | 7 |
| | Luyện phát âm đủ vòng nghe, nói, phân tích, luyện lại | 5 |
| | Có kế hoạch hoặc kết quả đo với người học | 5 |
| **Chất lượng AI (25)** | Giữ ngữ cảnh, đúng vai, đúng trình độ | 8 |
| | Góp ý đúng ít nhất 90%, sai sót được loại | 8 |
| | Chọn đúng công cụ, không bịa nguồn | 6 |
| | Tự nhiên, câu ngắn, hỏi tiếp hợp lý | 3 |
| **Chất lượng phần mềm (30)** | Kiến trúc rõ, thay được nhà cung cấp | 8 |
| | Kiểm thử tự động cho luồng chính và luồng lỗi | 8 |
| | Bảo mật, quyền riêng tư, xóa dữ liệu | 7 |
| | Xử lý lỗi micro, mạng, hạn mức | 4 |
| | Có số đo độ trễ và chi phí | 3 |
| **Trải nghiệm (20)** | Nói chuyện được mà không cần hướng dẫn | 6 |
| | Trung vị độ trễ từ lúc nói xong đến khi AI đáp dưới 5 giây | 5 |
| | Dùng được trên máy tính, điện thoại, máy tính bảng | 5 |
| | Điểm SUS từ 70 trở lên | 4 |

**Cách chấm từng tiêu chí:** 100% số điểm khi đạt và có bằng chứng; 60% khi chạy được nhưng còn lỗi nhỏ hoặc thiếu số đo; 30% khi mới có một phần; 0 khi chưa có. Tiêu chí về hiệu quả học tập không được tính đủ điểm nếu chỉ dựa vào điểm số trong ứng dụng.
