/**
 * Quản lý lần khám và phiên bản tóm tắt khám bệnh (YC-03, UI-03, UI-09).
 * <p>
 * Mỗi lần khám có thể có nhiều phiên bản tóm tắt. Quy trình:
 * <ol>
 *   <li>Bác sĩ tạo lần khám mới (trạng thái DRAFT)</li>
 *   <li>Bác sĩ nhập/sửa thông tin tóm tắt (tạo version mới hoặc sửa version nháp)</li>
 *   <li>Bác sĩ duyệt version</li>
 *   <li>Bác sĩ công bố version cho bệnh nhân xem (trạng thái PUBLISHED)</li>
 *   <li>Nếu cần chỉnh sửa, bác sĩ tạo version mới (phải có lý do thay đổi)</li>
 * </ol>
 * <p>
 * Chỉ version đã duyệt mới có thể công bố cho bệnh nhân.
 * Bệnh nhân chỉ thấy version đã được công bố.
 */
package com.taman.visit;
