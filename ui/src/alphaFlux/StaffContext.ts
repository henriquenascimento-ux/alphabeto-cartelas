import { createContext } from 'react';
import type { UserProfile } from './types';
export const StaffContext = createContext<UserProfile[]>([]);
