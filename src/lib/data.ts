import { Sale, InventoryItem, Expense, StaffMember, Shift, PayrollTransaction, ProductionLog, PointOfSale, DistributionLog, InventoryLog } from '@/lib/types';

// These arrays are now effectively empty, as all data is sourced from Firestore.
// They are kept to prevent import errors in files that might still reference them,
// but they should be considered deprecated and will be removed in a future cleanup.
export const salesData: Sale[] = [];
export const inventoryData: InventoryItem[] = [];
export const inventoryLogsData: InventoryLog[] = [];
export const expensesData: Expense[] = [];
export const staffData: StaffMember[] = [];
export const scheduleData: Shift[] = [];
export const payrollTransactions: PayrollTransaction[] = [];
export const productionData: ProductionLog[] = [];
export const pointsOfSaleData: PointOfSale[] = [];
export const distributionData: DistributionLog[] = [];

    