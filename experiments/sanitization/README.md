# Input Sanitization: quan sát trên Elgg

Elgg gốc gọi `filter_tags()` trong `vendor/elgg/elgg/engine/lib/input.php`. Hàm này chuyển dữ liệu tới hook `validate`, `input`; `_elgg_input_init()` đăng ký `_elgg_htmlawed_filter_tags()` để dùng htmLawed. Bản baseline của repository mẫu đã thay thân `filter_tags()` thành `return $var`, nên bỏ qua hook. Image phòng thủ Phase 8 kế thừa nguyên file từ `handsonsecurity/seed-elgg:original`.

Thử nghiệm thực tế dùng biểu mẫu chỉnh sửa `briefdescription` của **student_one trên stack Phase 8 riêng**, sau đó đọc `elgg_annotations.value`. Ba giá trị an toàn và kết quả đã đo nằm trong [báo cáo](../../docs/experiment_results.md). Tài khoản và hồ sơ thử nghiệm đã được trả lại giá trị ban đầu. Không chỉnh sửa database baseline.

Điểm cần trình bày: htmLawed cho phép một phần HTML hợp lệ. `filter_tags()` không có nghĩa là xóa mọi thẻ. Lọc đầu vào phụ thuộc hook, cấu hình và vị trí gọi; dữ liệu đã lưu từ trước hoặc đường ghi khác vẫn cần mã hóa đúng ngữ cảnh khi xuất.
