import { Sale, InventoryItem, Expense, StaffMember, Shift, PayrollTransaction, ProductionLog, PointOfSale, DistributionLog, InventoryLog } from '@/lib/types';

export const salesData: Sale[] = [
  { id: 'ORD001', customerName: 'Alice Johnson', date: '2023-10-26', total: 45.5, status: 'Paid', type: 'wholesale', items: [{ name: 'Sourdough Loaf', quantity: 2, unitPrice: 10.00 }, { name: 'Croissant', quantity: 5, unitPrice: 5.10 }] },
  { id: 'ORD002', customerName: 'Bob Williams', date: '2023-10-26', total: 22.0, status: 'Paid', type: 'wholesale', items: [{ name: 'Chocolate Chip Cookies', quantity: 12, unitPrice: 1.83 }] },
  { id: 'ORD003', customerName: 'Charlie Brown', date: '2023-10-25', total: 15.75, status: 'Pending', type: 'wholesale', items: [{ name: 'Blueberry Muffin', quantity: 3, unitPrice: 3.25 }, { name: 'Coffee', quantity: 1, unitPrice: 6.00 }] },
  { id: 'POS001', pointOfSaleId: 'POS001', pointOfSaleName: 'Boutique Principale', date: '2023-10-26', total: 13.5, status: 'Paid', type: 'pos', items: [{ name: 'Baguette', quantity: 1, unitPrice: 5.50 }, { name: 'Croissant', quantity: 1, unitPrice: 5.10 }, { name: 'Pain au chocolat', quantity: 1, unitPrice: 2.90 }] },
  { id: 'ORD005', customerName: 'Ethan Hunt', date: '2023-10-23', total: 32.0, status: 'Cancelled', type: 'wholesale', items: [{ name: 'Custom Birthday Cake', quantity: 1, unitPrice: 32.00 }] },
  { id: 'POS002', pointOfSaleId: 'POS002', pointOfSaleName: 'Marché Central', date: '2023-10-26', total: 12.5, status: 'Paid', type: 'pos', items: [{ name: 'Croissant', quantity: 2, unitPrice: 5.10 }, {name: 'Coffee', quantity: 1, unitPrice: 2.30}] },
  { id: 'POS003', pointOfSaleId: 'POS001', pointOfSaleName: 'Boutique Principale', date: '2023-10-26', total: 5.10, status: 'Paid', type: 'pos', items: [{ name: 'Croissant', quantity: 1, unitPrice: 5.10 }] },
  { id: 'POS004', pointOfSaleId: 'POS003', pointOfSaleName: 'Kiosque Plage', date: '2023-10-26', total: 20.4, status: 'Paid', type: 'pos', items: [{ name: 'Croissant', quantity: 4, unitPrice: 5.10 }] },
];

export const inventoryData: InventoryItem[] = [
  { id: 'INV001', name: 'All-Purpose Flour', type: 'Ingredient', quantity: 50, unit: 'kg', stockLevel: 'In Stock' },
  { id: 'INV002', name: 'Granulated Sugar', type: 'Ingredient', quantity: 25, unit: 'kg', stockLevel: 'In Stock' },
  { id: 'INV003', name: 'Unsalted Butter', type: 'Ingredient', quantity: 5, unit: 'kg', stockLevel: 'Low Stock' },
  { id: 'INV004', name: 'Yeast', type: 'Ingredient', quantity: 0.5, unit: 'kg', stockLevel: 'Low Stock' },
  { id: 'INV005', name: 'Sourdough Loaf', type: 'Finished Good', quantity: 15, unit: 'pcs', stockLevel: 'In Stock' },
  { id: 'INV006', name: 'Croissant', type: 'Finished Good', quantity: 8, unit: 'pcs', stockLevel: 'Low Stock' },
  { id: 'INV007', name: 'Baguette', type: 'Finished Good', quantity: 20, unit: 'pcs', stockLevel: 'In Stock' },
  { id: 'INV008', name: 'Chocolate Chips', type: 'Ingredient', quantity: 10, unit: 'kg', stockLevel: 'In Stock' },
  { id: 'INV009', name: 'Vanilla Extract', type: 'Ingredient', quantity: 0, unit: 'liters', stockLevel: 'Out of Stock' },
];

export const inventoryLogsData: InventoryLog[] = [
    {
        id: 'LOG001',
        date: '2023-10-25',
        items: [
            { itemId: 'INV001', itemName: 'All-Purpose Flour', quantity: 55, unit: 'kg' },
            { itemId: 'INV003', itemName: 'Unsalted Butter', quantity: 8, unit: 'kg' },
        ]
    },
    {
        id: 'LOG002',
        date: '2023-10-18',
        items: [
            { itemId: 'INV001', itemName: 'All-Purpose Flour', quantity: 60, unit: 'kg' },
            { itemId: 'INV002', itemName: 'Granulated Sugar', quantity: 30, unit: 'kg' },
            { itemId: 'INV003', itemName: 'Unsalted Butter', quantity: 10, unit: 'kg' },
        ]
    },
];

export const expensesData: Expense[] = [
  { id: 'EXP001', date: '2023-10-25', category: 'Ingredients', description: 'Flour and sugar order', amount: 350.0 },
  { id: 'EXP002', date: '2023-10-24', category: 'Utilities', description: 'Electricity Bill', amount: 150.0 },
  { id: 'EXP003', date: '2023-10-22', category: 'Wages', description: 'Weekly payroll', amount: 1200.0 },
  { id: 'EXP004', date: '2023-10-20', category: 'Marketing', description: 'Social media ads', amount: 75.0 },
  { id: 'EXP005', date: '2023-10-19', category: 'Other', description: 'New baking trays', amount: 200.0 },
];

export const staffData: StaffMember[] = [
  { id: 'STF001', name: 'Jane Doe', role: 'Manager', email: 'jane.doe@sweetspot.com', phone: '123-456-7890', hourlyRate: 25, monthlySalary: 4000 },
  { id: 'STF002', name: 'John Smith', role: 'Baker', email: 'john.smith@sweetspot.com', phone: '123-456-7891', hourlyRate: 20, monthlySalary: 3200 },
  { id: 'STF003', name: 'Emily White', role: 'Cashier', email: 'emily.white@sweetspot.com', phone: '123-456-7892', hourlyRate: 16 },
];

export const scheduleData: Shift[] = [
    { id: 'SFT001', staffId: 'STF002', staffName: 'John Smith', date: '2023-10-27', startTime: '06:00', endTime: '14:00' },
    { id: 'SFT002', staffId: 'STF003', staffName: 'Emily White', date: '2023-10-27', startTime: '08:00', endTime: '16:00' },
    { id: 'SFT003', staffId: 'STF001', staffName: 'Jane Doe', date: '2023-10-27', startTime: '09:00', endTime: '17:00' },
    { id: 'SFT004', staffId: 'STF002', staffName: 'John Smith', date: '2023-10-28', startTime: '06:00', endTime: '14:00' },
    { id: 'SFT005', staffId: 'STF003', staffName: 'Emily White', date: '2023-10-28', startTime: '08:00', endTime: '16:00' },
];


export const payrollTransactions: PayrollTransaction[] = [
    { id: 'TRN001', staffId: 'STF001', staffName: 'Jane Doe', date: '2023-10-31', amount: 4000, note: "Salaire d'Octobre" },
    { id: 'TRN002', staffId: 'STF002', staffName: 'John Smith', date: '2023-10-31', amount: 3200, note: "Salaire d'Octobre" },
    { id: 'TRN003', staffId: 'STF003', staffName: 'Emily White', date: '2023-10-31', amount: 2560, note: "Salaire d'Octobre (160h)" },
    { id: 'TRN004', staffId: 'STF001', staffName: 'Jane Doe', date: '2023-09-30', amount: 4000, note: "Salaire de Septembre" },
]

export const productionData: ProductionLog[] = [
    { id: 'PROD001', date: '2023-10-26', productName: 'Croissant', quantityProduced: 100, quantityFailed: 5, quantityForStaff: 10, quantityForSale: 85 },
    { id: 'PROD002', date: '2023-10-26', productName: 'Baguette', quantityProduced: 150, quantityFailed: 2, quantityForStaff: 5, quantityForSale: 143 },
    { id: 'PROD003', date: '2023-10-26', productName: 'Pain au chocolat', quantityProduced: 80, quantityFailed: 8, quantityForStaff: 8, quantityForSale: 64 },
    { id: 'PROD004', date: '2023-10-25', productName: 'Croissant', quantityProduced: 95, quantityFailed: 7, quantityForStaff: 10, quantityForSale: 78 },
    { id: 'PROD005', date: '2023-10-25', productName: 'Baguette', quantityProduced: 140, quantityFailed: 1, quantityForStaff: 5, quantityForSale: 134 },
    { id: 'PROD006', date: '2023-10-25', productName: 'Pain au chocolat', quantityProduced: 85, quantityFailed: 4, quantityForStaff: 8, quantityForSale: 73 },
];

export const pointsOfSaleData: PointOfSale[] = [
    { id: 'POS001', name: 'Boutique Principale', location: '123 Rue de la Pâtisserie, Ville' },
    { id: 'POS002', name: 'Marché Central', location: 'Stand 12, Marché Central, Ville' },
    { id: 'POS003', name: 'Kiosque Plage', location: 'Promenade de la Mer, Ville' },
];

export const distributionData: DistributionLog[] = [
    {
        id: 'DIST001',
        date: '2023-10-26',
        pointOfSaleId: 'POS001',
        pointOfSaleName: 'Boutique Principale',
        items: [
            { productName: 'Croissant', quantity: 50 },
            { productName: 'Baguette', quantity: 80 },
        ],
    },
    {
        id: 'DIST002',
        date: '2023-10-26',
        pointOfSaleId: 'POS002',
        pointOfSaleName: 'Marché Central',
        items: [
            { productName: 'Croissant', quantity: 35 },
            { productName: 'Pain au chocolat', quantity: 64 },
        ],
    },
    {
        id: 'DIST003',
        date: '2023-10-25',
        pointOfSaleId: 'POS001',
        pointOfSaleName: 'Boutique Principale',
        items: [
            { productName: 'Croissant', quantity: 40 },
            { productName: 'Baguette', quantity: 70 },
        ],
    },
     {
        id: 'DIST004',
        date: '2023-10-25',
        pointOfSaleId: 'POS003',
        pointOfSaleName: 'Kiosque Plage',
        items: [
            { productName: 'Croissant', quantity: 38 },
            { productName: 'Baguette', quantity: 64 },
            { productName: 'Pain au chocolat', quantity: 73 },
        ],
    },
];
