# FocusFlow - Setup for Local Machine

To run this application on your local machine, follow these steps:

## 1. Prerequisites
- **Node.js**: Install the latest stable version of [Node.js](https://nodejs.org/).
- **Git**: (Optional) To clone the repository.

## 2. Download the Code
If you are using AI Studio, you can download the project as a ZIP file:
1. Click the **Settings** (gear) icon in the AI Studio UI.
2. Select **Export to ZIP** or **Export to GitHub**.
3. Extract the ZIP file to a folder on your computer.

## 3. Install Dependencies
Open your terminal (Command Prompt, PowerShell, or Terminal) in the project folder and run:
```bash
npm install
```

## 4. Set Up Environment Variables
1. Create a new file in the root directory named `.env`.
2. Copy the contents of `.env.example` into your new `.env` file.
3. Ensure the Supabase URL and Anon Key are correct (they should already be filled in if you used the provided `.env.example`).

## 5. Set Up the Database (Supabase)
If you haven't already, run the following SQL in your Supabase **SQL Editor** to create the necessary tables and security rules:

```sql
-- Create tasks table
create table if not exists tasks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  text text not null,
  completed boolean default false,
  category text check (category in ('Work', 'Study', 'Personal')),
  created_at timestamp with time zone default now()
);

-- Create profiles table
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  theme text default 'dark',
  updated_at timestamp with time zone default now()
);

-- Enable RLS
alter table tasks enable row level security;
alter table profiles enable row level security;

-- Policies for Tasks
create policy "Users can view their own tasks" on tasks for select using (auth.uid() = user_id);
create policy "Users can insert their own tasks" on tasks for insert with check (auth.uid() = user_id);
create policy "Users can update their own tasks" on tasks for update using (auth.uid() = user_id);
create policy "Users can delete their own tasks" on tasks for delete using (auth.uid() = user_id);

-- Policies for Profiles
create policy "Users can view their own profile" on profiles for select using (auth.uid() = id);
create policy "Users can insert their own profile" on profiles for insert with check (auth.uid() = id);
create policy "Users can update their own profile" on profiles for update using (auth.uid() = id);

-- Trigger for new users
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, theme)
  values (new.id, 'dark');
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

## 6. Run the Application
Start the development server by running:
```bash
npm run dev
```
The app will be available at `http://localhost:3000` (or the port specified in your terminal).

## 7. Build for Production
To create a production-ready build:
```bash
npm run build
```
The output will be in the `dist/` folder.
