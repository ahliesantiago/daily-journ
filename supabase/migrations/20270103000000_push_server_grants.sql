-- The send-push function reads due messages and marks them sent, and removes devices the push
-- service no longer knows. New tables aren't granted to the server role automatically
grant select, update, delete on table public.push_messages to service_role;
grant select, delete on table public.push_devices to service_role;
