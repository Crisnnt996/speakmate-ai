# Cơ sở khoa học

Tài liệu này trả lời năm câu hỏi của đề bài cho từng tính năng. Phần lớn nghiên cứu được đọc ở mức tóm tắt và thông tin xuất bản, chưa đọc toàn văn. DOI đã được đối chiếu với Crossref ngày 30/12/2026.

**Điều có thể nói:** thiết kế của SpeakMate phù hợp với các nguyên lý đã có bằng chứng.
**Điều chưa thể nói:** SpeakMate cải thiện tiếng Anh, hoặc đạt mức hiệu quả như các nghiên cứu dưới đây. Muốn khẳng định cần thử nghiệm với người học thật, xem [đánh giá](danh-gia.md).

## Tóm tắt

| Tính năng | Nguyên lý | Bằng chứng chính | Áp dụng trực tiếp? |
|---|---|---|---|
| Hội thoại tự do | Dạy học giao tiếp (CLT), Dialogue-based CALL | Bibauw và cs. 2022 [1] | Một phần |
| Theo chủ đề, tự tạo tình huống | Dạy học qua nhiệm vụ (TBLT) | Bryfonski & McKay 2019 [3] | Gián tiếp |
| Ba chế độ sửa lỗi | Corrective feedback | Lyster & Saito 2010 [7]; Li 2010 [8] | Gián tiếp |
| Hình ảnh, video | Multimedia learning | Mayer và cs. 2014 [10] | Gián tiếp |
| Luyện phát âm | HVPT, CAPT, ưu tiên dễ hiểu | Uchihara và cs. 2025 [12]; Ngo và cs. 2024 [14] | Một phần |
| Báo cáo, ôn tập giãn cách | Spaced practice | Kim & Webb 2022 [16] | Một phần |
| Độ khó theo trình độ | CEFR | Council of Europe 2020 [19] | Khung tham chiếu |

## 1. Hội thoại tự do bằng giọng nói

1. **Nguyên lý.** Ngôn ngữ được học khi dùng để trao đổi điều có nghĩa. Năng lực giao tiếp gồm cả ngữ pháp, tính phù hợp xã hội và chiến lược giao tiếp (Canale & Swain 1980 [2]).
2. **Nghiên cứu hỗ trợ.** Tổng hợp 17 nghiên cứu với 803 người học ghi nhận hệ thống hội thoại có tác động trung bình, d = 0,58, khoảng tin cậy 95% từ 0,35 đến 0,82 [1]. Một tổng hợp mới hơn gồm 16 nghiên cứu cho g = 0,61 [6].
3. **Áp dụng trực tiếp?** Một phần. Cùng loại hệ thống, nhưng phần lớn hệ thống được nghiên cứu dùng luật có sẵn, chưa phải mô hình ngôn ngữ lớn.
4. **Hạn chế.** Mẫu nhỏ, có dấu hiệu thiên lệch công bố, nhiều tác giả tự đánh giá hệ thống của mình [1]. Triển khai CLT ở Đông Á gặp trở ngại về lớp đông và văn hóa thi cử [5].
5. **Cách kiểm chứng.** So sánh bài nói trước và sau 4 tuần giữa nhóm dùng SpeakMate và nhóm tự luyện cùng thời lượng, người chấm không biết nhóm.

> Đề bài ghi d = 0,59 cho Bibauw và cộng sự. Kết quả chung trong bài báo là 0,58; con số 0,59 là của phân tích nhóm con.

**Trong sản phẩm:** AI nói tối đa vài câu ngắn, mỗi lượt một câu hỏi, giữ ngữ cảnh 24 tin nhắn gần nhất, và không mở lời khi người học đang nói.

## 2. Giao tiếp theo chủ đề và tình huống tự tạo

1. **Nguyên lý.** Người học hoàn thành một nhiệm vụ giống đời thật, có kết quả rõ ràng.
2. **Nghiên cứu hỗ trợ.** Bryfonski & McKay [3] tổng hợp 52 nghiên cứu về chương trình TBLT, d = 0,93.
3. **Áp dụng trực tiếp?** Gián tiếp. Bằng chứng đến từ chương trình trên lớp kéo dài có giáo viên, không phải các buổi 10 phút với AI.
4. **Bằng chứng trái chiều.** Boers và cs. [4] chỉ ra vấn đề trong cách chọn và tính toán của tổng hợp trên. Xuan và cs. [20] ước tính lại thấp hơn, g = 0,61, và khuyên thận trọng. Boers & Faez [21] tiếp tục tranh luận.
5. **Cách kiểm chứng.** Đo tỷ lệ hoàn thành mục tiêu của chủ đề ở lần 1 và lần 3, do người chấm độc lập xem bản ghi lời thoại.

**Trong sản phẩm:** mỗi chủ đề có tình huống, mục tiêu, vai và từ vựng. Báo cáo chỉ ghi "đã làm được" khi trích được đúng lời người học.

## 3. Ba chế độ sửa lỗi

1. **Nguyên lý.** Phản hồi sửa lỗi giúp người học nhận ra khoảng cách giữa câu mình nói và câu đúng.
2. **Nghiên cứu hỗ trợ.** Lyster & Saito [7]: 15 nghiên cứu, 827 người học, phản hồi có hiệu quả, và gợi để người học tự sửa hiệu quả hơn nhắc lại câu đúng. Li [8]: 33 nghiên cứu, hiệu quả trung bình.
3. **Áp dụng trực tiếp?** Gián tiếp, vì phản hồi trong các nghiên cứu do giáo viên đưa ra trên lớp.
4. **Hạn chế.** Với hệ thống hội thoại, bằng chứng chưa thống nhất: Bibauw và cs. [1] thấy phản hồi có lợi, còn Hou & Min [6] không thấy khác biệt có ý nghĩa. AI có thể sửa sai hoặc bỏ sót lỗi.
5. **Cách kiểm chứng.** Hai giáo viên chấm độc lập 100 góp ý (đúng, sai, bỏ sót). So tỷ lệ lặp lại cùng loại lỗi giữa ba chế độ.

**Trong sản phẩm:** người học tự chọn chế độ vì chưa có bằng chứng một chế độ tốt cho tất cả. Trang Ôn tập yêu cầu tự nói lại câu đúng trước khi xem đáp án, theo hướng gợi tự sửa.

## 4. Hình ảnh và video

1. **Nguyên lý.** Kết hợp hình và lời giúp hiểu nội dung nếu không gây quá tải (Mayer & Moreno 2003 [9]).
2. **Nghiên cứu hỗ trợ.** Với người học ngôn ngữ thứ hai, thêm video vào lời kể tốc độ chậm giúp hiểu hơn, d = 0,63 [10].
3. **Áp dụng trực tiếp?** Gián tiếp. Thí nghiệm đo hiểu nội dung ngắn hạn, không đo khả năng nói.
4. **Bằng chứng trái chiều.** Cũng trong nghiên cứu đó, thêm phụ đề khi lời kể nhanh không giúp ích [10]. Hình ảnh thừa có thể gây xao nhãng.
5. **Cách kiểm chứng.** So độ dài và số chi tiết trong câu mô tả khi có ảnh và không có ảnh, cùng một nhóm chủ đề.

**Trong sản phẩm:** tối đa 3 ảnh mỗi lượt, video chỉ hiện khi người học đồng ý, và người học có thể ẩn lời của AI để luyện nghe.

## 5. Luyện phát âm

1. **Nguyên lý.** Nghe phân biệt âm với nhiều giọng khác nhau (HVPT), phản hồi ngay, và ưu tiên dễ hiểu hơn giọng bản ngữ.
2. **Nghiên cứu hỗ trợ.** HVPT cải thiện khả năng nghe phân biệt: 79 nghiên cứu, g = 0,92 so với trước khi học và 0,67 so với nhóm đối chứng [12]. Luyện nghe phân biệt cũng giúp phát âm, ở mức 0,54 [13]. Luyện phát âm có nhận dạng giọng nói: 15 nghiên cứu, g = 0,69 [14].
3. **Áp dụng trực tiếp?** Một phần. Bài "Nghe và chọn" dùng 5 giọng nhưng là giọng tổng hợp, còn HVPT thường dùng giọng người thật.
4. **Hạn chế.** Hiệu quả nhỏ khi tự luyện một mình và với trọng âm, ngữ điệu [14]. Ít nghiên cứu CAPT đo độ dễ hiểu thật sự [15]. Giọng nước ngoài không đồng nghĩa khó hiểu [11].
5. **Cách kiểm chứng.** Kiểm tra nghe cặp âm trước và sau với từ chưa luyện. Cho người nghe thật chép lại câu người học nói để đo độ dễ hiểu. So điểm của Azure với điểm của giáo viên trên cùng bản ghi.

**Trong sản phẩm:** điểm lấy từ dịch vụ phân tích âm thanh, không suy từ văn bản nhận dạng. Thiếu điểm thì ghi "Chưa có". Ngưỡng 60 để gợi ý luyện lại là lựa chọn của nhóm, không phải chuẩn khoa học.

## 6. Báo cáo và ôn tập giãn cách

1. **Nguyên lý.** Ôn nhiều lần cách nhau giúp nhớ lâu hơn ôn dồn.
2. **Nghiên cứu hỗ trợ.** Kim & Webb [16]: 48 thí nghiệm, 3.411 người học, hiệu quả trung bình đến lớn. Với độ trôi chảy khi nói, Kakitani & Kormos [17] so khoảng cách 1 ngày và 7 ngày trên 116 người học, hai cách cho kết quả tương đương.
3. **Áp dụng trực tiếp?** Trực tiếp cho từ vựng và ngữ pháp, chưa rõ cho phát âm.
4. **Bằng chứng trái chiều.** Khoảng cách tăng dần không hơn khoảng cách đều [16]. Lặp lại dồn cũng có lợi cho trôi chảy trong vài điều kiện [18].
5. **Cách kiểm chứng.** Chia ngẫu nhiên các mục của cùng người học thành hai nhóm có ôn và không ôn, kiểm tra sau 30 ngày.

**Trong sản phẩm:** lịch 1, 3, 7, 14, 30 ngày. Đây là lựa chọn thực dụng cho dễ dùng, không được trình bày là lịch tối ưu.

## 7. Cá nhân hóa theo CEFR

CEFR Companion Volume [19] là khung mô tả năng lực do chuyên gia xây dựng, không phải thí nghiệm chứng minh hiệu quả. Thang phát âm của khung này nhấn mạnh độ dễ hiểu. SpeakMate dùng năm mức A1 đến C1 để điều chỉnh độ dài câu, từ vựng và câu hỏi của AI.

Hạn chế: người học tự chọn trình độ, AI chỉ bám theo mức đó tương đối. Kiểm chứng bằng cách cho giáo viên xếp mức các câu AI nói ra mà không biết mức đã chọn.

## 8. Avatar

Nhóm chưa tìm được bằng chứng đủ mạnh rằng avatar giúp học tốt hơn. Avatar trong SpeakMate phục vụ trải nghiệm: cho biết hệ thống đang nghe, đang nghĩ hay đang nói. Cần đo xem nó giúp ích hay gây xao nhãng bằng cách so hai phiên bản có và không có avatar.

## Tài liệu tham khảo

1. Bibauw, S., Van den Noortgate, W., François, T., & Desmet, P. (2022). Dialogue systems for language learning: A meta-analysis. *Language Learning & Technology, 26*(1), 1–24. https://hdl.handle.net/10125/73488
2. Canale, M., & Swain, M. (1980). *Applied Linguistics, 1*(1), 1–47. https://doi.org/10.1093/applin/1.1.1
3. Bryfonski, L., & McKay, T. H. (2019). *Language Teaching Research, 23*(5), 603–632. https://doi.org/10.1177/1362168817744389
4. Boers, F., Bryfonski, L., Faez, F., & McKay, T. (2021). *Studies in Second Language Acquisition, 43*(1), 2–24. https://doi.org/10.1017/S0272263120000327
5. Littlewood, W. (2007). *Language Teaching, 40*(3), 243–249. https://doi.org/10.1017/S0261444807004363
6. Hou & Min (2026). *ReCALL, 38*(1), 40–56. https://doi.org/10.1017/S0958344025100268
7. Lyster, R., & Saito, K. (2010). Oral feedback in classroom SLA: A meta-analysis. *Studies in Second Language Acquisition, 32*(2), 265–302. https://doi.org/10.1017/S0272263109990520
8. Li, S. (2010). *Language Learning, 60*(2), 309–365. https://doi.org/10.1111/j.1467-9922.2010.00561.x
9. Mayer, R. E., & Moreno, R. (2003). *Educational Psychologist, 38*(1), 43–52. https://doi.org/10.1207/S15326985EP3801_6
10. Mayer, R. E., Lee, H., & Peebles, A. (2014). *Applied Cognitive Psychology, 28*(5), 653–660. https://doi.org/10.1002/acp.3050
11. Munro, M. J., & Derwing, T. M. (1995). *Language Learning, 45*(1), 73–97. https://doi.org/10.1111/j.1467-1770.1995.tb00963.x
12. Uchihara, T., Karas, M., & Thomson, R. I. (2025). *Studies in Second Language Acquisition, 47*(3), 794–827. https://doi.org/10.1017/S0272263125100879
13. Sakai, M., & Moorman, C. (2018). *Applied Psycholinguistics, 39*(1), 187–224. https://doi.org/10.1017/S0142716417000418
14. Ngo, Chen, & Lai (2024). *ReCALL, 36*(1), 4–21. https://doi.org/10.1017/S0958344023000113
15. Amrate & Tsai (2025). Computer-assisted pronunciation training: A systematic review. *ReCALL, 37*(1), 22–42. https://doi.org/10.1017/S0958344024000181
16. Kim, S. K., & Webb, S. (2022). *Language Learning, 72*(1), 269–319. https://doi.org/10.1111/lang.12479
17. Kakitani, J., & Kormos, J. (2024). The effects of distributed practice on second language fluency development. *Studies in Second Language Acquisition, 46*(3), 770–794. https://doi.org/10.1017/S0272263124000251
18. Suzuki, Y., & Hanzawa, K. (2022). *Studies in Second Language Acquisition, 44*(2), 536–561. https://doi.org/10.1017/S0272263121000358
19. Council of Europe (2020). *Common European Framework of Reference for Languages: Companion volume*. ISBN 978-92-871-8621-8. https://www.coe.int/lang-cefr
20. Xuan, Cheung, & Liu (2025). *Language Teaching Research, 29*(7), 2949–2962. https://doi.org/10.1177/13621688221131127
21. Boers, F., & Faez, F. (2026). *Language Teaching Research, 30*(3), 1525–1543. https://doi.org/10.1177/13621688231167573
