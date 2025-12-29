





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

export type InventoryMovement = {
    id: string;
    date: string;
    itemId: string;
    itemName: string;
    type: 'Achat' | 'Relevé' | 'Vente' | 'Perte' | 'Autre';
    quantityChange: number;
    newQuantity: number;
    relatedDocId?: string;
};

export type AccountType = 'Caisse' | 'Banque' | 'Espèce';

export type Expense = {
  id: string;
  date: string;
  category: 'Logistique' | 'Maintenance' | 'Matières premières' | 'Impôt et taxe' | 'Autres' | 'Personnel';
  description: string;
  amount: number;
  account: AccountType;
};

export type Role = 'Pointeur' | 'Manager' | 'RAF' | 'Responsable PEC';

export type StaffMember = {
  id: string;
  name:string;
  poste: string; // Job title within the company
  role?: Role; // Access role for the application (optional)
  email: string;
  phone: string;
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
    account: AccountType;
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

export type AccountTransfer = {
    id: string;
    date: string;
    fromAccount: 'Caisse' | 'Banque' | 'Espèce';
    toAccount: 'Caisse' | 'Banque' | 'Espèce';
    amount: number;
    description?: string;
};

// Types for Permissions
export type RolePermissions = {
    id?: Role; // Le nom du rôle (ex: "Pointeur")
    allowedRoutes: string[]; // Liste des routes autorisées (ex: ["/inventory", "/production"])
};
    
    

    

    
