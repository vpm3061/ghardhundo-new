-- Official developer walkthrough, shared by the six project unit listings.
alter table public.properties add column if not exists video_url text;
update public.properties
set video_url = 'https://www.ganpaticapitalcourt.co/assets/video/walkthrough.mp4'
where rera_number = 'UPRERAPRJ126611/06/2026'
  and slug like 'ganpati-capital-court-%'
  and is_active;
