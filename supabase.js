// supabase.js
const supabaseUrl = 'https://fzpsgtuvvfqxjoifuahu.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ6cHNndHV2dmZxeGpvaWZ1YWh1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAzNzM1ODAsImV4cCI6MjEwNTk0OTU4MH0.BllM6uM0heccSq9kmZMSqmlSxvgfaNDC6-Xw-oU-btI';

const { createClient } = supabase;
window.supabaseClient = createClient(supabaseUrl, supabaseKey);