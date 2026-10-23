INSERT INTO users
  (id,employee_id,full_name,email,department,job_title,site,roles,password_hash,completed_onboarding)
VALUES
  ('user-employee','ML-2022-084','Nguyễn Minh Anh','minhanh@mylan.vn','Ban Chuyển đổi số & Truyền thông nội bộ','Product Designer','KCN Long Đức, Trà Vinh','["EMPLOYEE"]','mock',FALSE),
  ('user-hr','ML-HR-001','Trần Thu Hà','thuha@mylan.vn','Ban Văn hóa Doanh nghiệp','HR Culture Manager','KCN Long Đức, Trà Vinh','["EMPLOYEE","HR"]','mock',TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO events
  (id,title,category,start_at,end_at,location,capacity,registered_count,description,status,created_by,created_at)
VALUES
  ('api-cau-long-2026','Giải cầu lông Mỹ Lan Open 2026','SPORTS','2026-11-21T07:30:00+07:00','2026-11-21T16:30:00+07:00','Nhà thi đấu Đa năng Mỹ Lan',96,80,'Giải đấu nội bộ kết nối các khối.','PUBLISHED','user-hr','2026-09-10T08:00:00+07:00'),
  ('api-ai-workshop-2026','Workshop ứng dụng Generative AI','LEARNING','2026-12-04T14:00:00+07:00','2026-12-04T16:30:00+07:00','Hội trường Sen Trắng',50,38,'Ứng dụng AI an toàn trong công việc.','PUBLISHED','user-hr','2026-09-18T08:00:00+07:00')
ON CONFLICT (id) DO NOTHING;

INSERT INTO admin_settings
  (id,email_notifications,approval_digest,automatic_checkin,require_two_approvers)
VALUES (1,TRUE,TRUE,TRUE,FALSE)
ON CONFLICT (id) DO NOTHING;
