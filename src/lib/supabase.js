import { createClient } from '@supabase/supabase-js';
import 'react-native-url-polyfill/auto';

// 2. Resimden aldığın URL buraya:
const supabaseUrl = 'https://rplyfsyrvcxddsydfqil.supabase.co'; 

// 1. Resimden aldığın "Publishable key" buraya:
const supabaseAnonKey = 'sb_publishable_nON2yaAwm-pU50FVcFjnQA_1Q4epYiS';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);