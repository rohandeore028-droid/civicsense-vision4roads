-- Run this once in your Supabase Project -> SQL Editor

create table if not exists public.users (
  id text primary key,
  role text not null,
  name text not null,
  email text unique not null,
  phone text default '',
  ward text default '',
  badge_id text default '',
  department text default '',
  password_hash text not null,
  created_at timestamptz default now()
);

create table if not exists public.reports (
  id text primary key,
  citizen_id text not null,
  citizen_name text not null,
  citizen_email text default '',
  citizen_phone text default '',
  primary_class_id integer not null,
  primary_class_name text not null,
  confidence double precision default 0,
  priority_score integer default 50,
  severity text default 'Medium',
  needs_manual_inspection boolean default false,
  classification_source text default 'yolo',
  conflict_note text default '',
  department text not null,
  detections jsonb default '[]'::jsonb,
  image_url text,
  cloud_image_url text,
  location text not null,
  ward text default '',
  coordinates jsonb,
  description text default '',
  description_nlp jsonb,
  status text default 'Submitted',
  assigned_to text default '',
  municipal_notes text default '',
  resolved_image_url text,
  cloud_resolved_image_url text,
  resolved_at timestamptz,
  model_mode text default 'yolo',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Create a public storage bucket named "civic-images" for uploaded & resolved photos
insert into storage.buckets (id, name, public)
values ('civic-images', 'civic-images', true)
on conflict (id) do nothing;
