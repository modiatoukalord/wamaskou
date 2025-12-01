export type Sale = {
  id: string;
  customerName?: string; // Optional for PoS sales
  pointOfSaleId?: string;
  pointOfSaleName?: string;
  date: string;
  total: number;
  status: 'Paid' | 'Pending' | 'Cancelled';
  type: 'wholesale' | 'pos';
  items: {
    name: string;
    quantity: number;
    unitPrice: number;
  }[];
};

export type InventoryItem = {
  id: string;
  name: string;
  type: 'Ingredient' | 'Finished Good';
  quantity: number;
  unit: string;
  stockLevel: 'In Stock' | 'Low Stock' | 'Out of Stock';
  criticalThreshold?: number;
};

export type InventoryLog = {
    id: string;
    date: string;
    items: {
        itemId: string;
        itemName: string;
        quantity: number;
        unit: string;
    }[];
};

export type Expense = {
  id: string;
  date: string;
  category: 'Ingredients' | 'Utilities' | 'Wages' | 'Marketing' | 'Other';
  description: string;
  amount: number;
};

export type StaffMember = {
  id: string;
  name:string;
  role: 'Baker' | 'Cashier' | 'Manager';
  email: string;
  phone: string;
  hourlyRate: number;
  contractHours?: number;
  monthlySalary?: number;
};

export type Shift = {
  id: string;
  staffId: string;
  staffName: string;
  date: string;
  startTime: string;
  endTime: string;
};

export type PayrollTransaction = {
    id: string;
    staffId: string;
    staffName: string;
    date: string;
    amount: number;
    note?: string;
}

export type ProductionLog = {
    id: string;
    date: string;
    productName: string;
    quantityProduced: number;
    quantityFailed: number;
    quantityForStaff: number;
    quantityForSale: number;
}

export type PointOfSale = {
    id: string;
    name: string;
    location: string;
};

export type Product = {
    id: string;
    name: string;
    category: string;
    price: number;
}

export type DistributionLog = {
    id: string;
    date: string;

    pointOfSaleId: string;
    pointOfSaleName: string;
    items: {
        productName: string;
        quantity: number;
    }[];
};

export type Recipe = {
    id: string;
    name: string;
    description: string;
    instructions: string;
    ingredients: {
        ingredientId: string;
        ingredientName: string;
        quantity: number;
        unit: string;
    }[];
};
    
    
