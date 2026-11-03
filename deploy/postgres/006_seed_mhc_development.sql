UPDATE users SET roles='["EMPLOYEE","HR","MHC_MANAGER"]'::jsonb WHERE id='user-hr';

INSERT INTO users
  (id,employee_id,full_name,email,department,job_title,site,company,roles,password_hash,completed_onboarding)
VALUES
  ('user-mhc-1','ML-2020-033','Hàn Thanh Nhân','thanhnhan@mylan.vn','MDS - Sale','Nhân viên Kinh doanh','KCN Long Đức, Trà Vinh','Mỹ Lan Group','["EMPLOYEE"]','mock',TRUE),
  ('user-mhc-2','ML-2020-060','Lý Hùng','lyhung@mylan.vn','IT','Chuyên viên IT','KCN Long Đức, Trà Vinh','Mỹ Lan Group','["EMPLOYEE"]','mock',TRUE),
  ('user-mhc-3','ML-2019-052','Lê Minh Trung','minhtrung@mylan.vn','IT','Nhân viên IT','KCN Long Đức, Trà Vinh','Mỹ Lan Group','["EMPLOYEE"]','mock',TRUE),
  ('user-mhc-4','ML-2019-179','Phan Thanh Vân','thanhvan@mylan.vn','IT','Trưởng nhóm IT','KCN Long Đức, Trà Vinh','Mỹ Lan Group','["EMPLOYEE"]','mock',TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO clubs
  (id,name,category,description,leader_name,member_count,status,mhc_eligible)
VALUES
  ('eco-run','Mỹ Lan Eco Run Club','SPORT','Chạy bộ 5 km, 10 km và bán marathon quanh KCN Long Đức.','Phạm Quốc An',145,'ACTIVE',TRUE),
  ('bong-da','CLB Bóng đá Mỹ Lan','SPORT','Sân chơi bóng đá phong trào và giải nội bộ hằng quý.','Nguyễn Văn Hùng',120,'ACTIVE',TRUE),
  ('cau-long-chien-binh','CLB Cầu lông Chiến Binh','SPORT','Rèn luyện thể lực và tinh thần đồng đội.','Đỗ Hoàng Minh',78,'ACTIVE',TRUE),
  ('sach-tra','CLB Sách & Trà Mỹ Lan','CULTURE','Không gian đọc sách và kết nối chân thành.','Nguyên Nguyễn',112,'ACTIVE',FALSE)
ON CONFLICT DO NOTHING;

UPDATE clubs SET mhc_eligible=TRUE WHERE category='SPORT';

INSERT INTO club_memberships (club_id,user_id,joined_at,source)
VALUES
  ('cau-long-chien-binh','user-mhc-1','2026-05-25T08:00:00+07:00','MHC'),
  ('cau-long-chien-binh','user-mhc-2','2026-05-25T08:00:00+07:00','MHC'),
  ('bong-da','user-mhc-3','2026-05-25T08:00:00+07:00','MHC'),
  ('cau-long-chien-binh','user-mhc-4','2026-05-25T08:00:00+07:00','MHC')
ON CONFLICT DO NOTHING;

INSERT INTO mhc_members
  (id,user_id,status,joined_at,left_at,reason_in,reason_out,sport,notes,screening_year,created_by,updated_at)
VALUES
  ('mhc-1','user-mhc-1','ACTIVE','2026-05-25T08:00:00+07:00',NULL,'Viêm gan',NULL,'Đá bóng','22',2026,'user-hr','2026-09-01T08:00:00+07:00'),
  ('mhc-2','user-mhc-2','ACTIVE','2014-05-21T08:00:00+07:00',NULL,'Mỡ máu',NULL,'Tennis',NULL,2026,'user-hr','2026-09-01T08:00:00+07:00'),
  ('mhc-3','user-mhc-3','LEFT','2020-10-09T08:00:00+07:00','2026-10-21T08:00:00+07:00','Mỡ máu','Chuyển công tác','Đá cầu','ok',2026,'user-hr','2026-10-21T08:00:00+07:00'),
  ('mhc-4','user-mhc-4','ACTIVE','2016-10-17T08:00:00+07:00',NULL,'Mỡ máu',NULL,'Chạy bộ','ok',2026,'user-hr','2026-09-01T08:00:00+07:00'),
  ('mhc-employee','user-employee','ACTIVE','2026-10-01T08:00:00+07:00',NULL,'Mỡ máu nhẹ',NULL,'Cầu lông','Cần duy trì 3 buổi/tuần',2026,'user-hr','2026-10-01T08:00:00+07:00')
ON CONFLICT DO NOTHING;

INSERT INTO mhc_screening_records
  (id,user_id,year,risk_level,eligible,reason,screened_at,created_by,created_at)
VALUES
  ('screening-1','user-mhc-1',2026,'HIGH',TRUE,'Viêm gan','2026-05-20T08:00:00+07:00','user-hr','2026-10-01T08:00:00+07:00'),
  ('screening-2','user-mhc-2',2026,'MEDIUM',TRUE,'Mỡ máu','2026-05-20T08:00:00+07:00','user-hr','2026-10-01T08:00:00+07:00'),
  ('screening-3','user-mhc-3',2026,'MEDIUM',TRUE,'Mỡ máu','2026-05-20T08:00:00+07:00','user-hr','2026-10-01T08:00:00+07:00'),
  ('screening-4','user-mhc-4',2026,'MEDIUM',TRUE,'Mỡ máu','2026-05-20T08:00:00+07:00','user-hr','2026-10-01T08:00:00+07:00'),
  ('screening-employee','user-employee',2026,'LOW',TRUE,'Mỡ máu nhẹ','2026-10-01T08:00:00+07:00','user-hr','2026-10-01T08:00:00+07:00')
ON CONFLICT DO NOTHING;

INSERT INTO mhc_club_assignments
  (id,member_id,club_id,started_at,ended_at,assigned_by,reason)
VALUES
  ('assignment-1','mhc-1','cau-long-chien-binh','2026-05-25T08:00:00+07:00',NULL,'user-hr',NULL),
  ('assignment-2','mhc-2','cau-long-chien-binh','2014-05-21T08:00:00+07:00',NULL,'user-hr',NULL),
  ('assignment-3','mhc-3','bong-da','2020-10-09T08:00:00+07:00','2026-10-21T08:00:00+07:00','user-hr','Chuyển công tác'),
  ('assignment-4','mhc-4','cau-long-chien-binh','2016-10-17T08:00:00+07:00',NULL,'user-hr',NULL)
ON CONFLICT DO NOTHING;

INSERT INTO club_sessions
  (id,club_id,title,starts_at,ends_at,location,topic,coach,mhc_required,status,created_by,created_at)
VALUES
  ('session-cau-long-1006','cau-long-chien-binh','Sinh hoạt CLB Cầu lông Chiến Binh','2026-10-06T17:45:00+07:00','2026-10-06T19:15:00+07:00','Nhà thi đấu đa năng Mỹ Lan','Kỹ thuật cầu lông cơ bản','Đỗ Hoàng Minh',TRUE,'COMPLETED','user-hr','2026-10-01T08:00:00+07:00'),
  ('session-cau-long-1022','cau-long-chien-binh','Sinh hoạt CLB Cầu lông Chiến Binh','2026-10-22T17:45:00+07:00','2026-10-22T19:15:00+07:00','Nhà thi đấu đa năng Mỹ Lan','Chiến thuật đánh đôi','Đỗ Hoàng Minh',TRUE,'COMPLETED','user-hr','2026-10-01T08:00:00+07:00'),
  ('session-cau-long-1029','cau-long-chien-binh','Rèn luyện sức khỏe · CLB Cầu lông Chiến Binh','2026-10-29T17:45:00+07:00','2026-10-29T19:15:00+07:00','Nhà thi đấu đa năng Mỹ Lan','Thể lực và phản xạ','Đỗ Hoàng Minh',TRUE,'SCHEDULED','user-hr','2026-10-01T08:00:00+07:00'),
  ('session-cau-long-1105','cau-long-chien-binh','Rèn luyện sức khỏe · CLB Cầu lông Chiến Binh','2026-11-05T17:45:00+07:00','2026-11-05T19:15:00+07:00','Nhà thi đấu đa năng Mỹ Lan','Thi đấu nội bộ','Đỗ Hoàng Minh',TRUE,'SCHEDULED','user-hr','2026-10-01T08:00:00+07:00'),
  ('session-eco-run-1025','eco-run','Chạy bộ sức khỏe · Eco Run Club','2026-10-25T06:00:00+07:00','2026-10-25T07:15:00+07:00','Cổng KCN Long Đức','Chạy 5 km','Phạm Quốc An',TRUE,'SCHEDULED','user-hr','2026-10-01T08:00:00+07:00'),
  ('session-eco-run-1101','eco-run','Chạy bộ sức khỏe · Eco Run Club','2026-11-01T06:00:00+07:00','2026-11-01T07:30:00+07:00','Cổng KCN Long Đức','Chạy 10 km','Phạm Quốc An',TRUE,'SCHEDULED','user-hr','2026-10-01T08:00:00+07:00'),
  ('session-bong-da-1027','bong-da','Rèn luyện sức khỏe · CLB Bóng đá Mỹ Lan','2026-10-27T17:30:00+07:00','2026-10-27T19:00:00+07:00','Sân bóng KCN Long Đức','Chiến thuật 5-3-2','Nguyễn Văn Hùng',TRUE,'SCHEDULED','user-hr','2026-10-01T08:00:00+07:00'),
  ('session-sach-tra-1030','sach-tra','Sinh hoạt CLB Sách & Trà Mỹ Lan','2026-10-30T18:30:00+07:00','2026-10-30T20:00:00+07:00','Tầng Thư viện, Tòa Innovation','Sách & Trà tháng 10','Nguyên Nguyễn',FALSE,'SCHEDULED','user-hr','2026-10-01T08:00:00+07:00')
ON CONFLICT DO NOTHING;

INSERT INTO session_attendance
  (id,session_id,user_id,status,reason,recorded_at,source,recorded_by)
VALUES
  ('attendance-1','session-cau-long-1006','user-mhc-1','PRESENT',NULL,'2026-10-06T18:05:00+07:00','QR','user-hr'),
  ('attendance-2','session-cau-long-1006','user-mhc-2','ABSENT','Bận công tác','2026-10-06T19:30:00+07:00','MANUAL','user-hr'),
  ('attendance-3','session-cau-long-1006','user-mhc-4','EXCUSED','Khám bệnh','2026-10-06T10:00:00+07:00','SELF','user-hr'),
  ('attendance-4','session-cau-long-1022','user-mhc-1','PRESENT',NULL,'2026-10-22T18:02:00+07:00','QR','user-hr'),
  ('attendance-5','session-cau-long-1022','user-mhc-2','PRESENT',NULL,'2026-10-22T18:05:00+07:00','QR','user-hr'),
  ('attendance-6','session-cau-long-1022','user-mhc-4','PRESENT',NULL,'2026-10-22T18:08:00+07:00','QR','user-hr')
ON CONFLICT DO NOTHING;

INSERT INTO notifications
  (id,user_id,category,title,description,href,action_label,is_read,created_at)
VALUES
  ('notification-mhc-select-clb','user-employee','MHC','Bạn cần chọn CLB rèn luyện MHC','Hội MHC yêu cầu mỗi hội viên chọn 01 CLB thể thao để ghi nhận lịch rèn luyện.','/mhc/select-club','Chọn CLB ngay',FALSE,'2026-10-01T08:00:00+07:00'),
  ('notification-mhc-session','user-mhc-1','MHC','Buổi rèn luyện sắp diễn ra','CLB Cầu lông Chiến Binh · 29/10/2026 lúc 17:45 tại Nhà thi đấu đa năng.','/mhc','Xem lịch rèn luyện',FALSE,'2026-10-23T08:00:00+07:00')
ON CONFLICT DO NOTHING;
