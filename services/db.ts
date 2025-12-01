
import { User, UserRole, Product, Supplier, Transaction, StoreSettings, Customer, ItemType, UnitOfMeasure, CashUpReport, OrderModifier } from '../types';

// Initial Seed Data
const INITIAL_USERS: User[] = [
  { id: '1', username: 'admin', role: UserRole.ADMIN, passwordHash: 'admin123' },
];

const INITIAL_PRODUCTS: Product[] = [];

const INITIAL_SETTINGS: StoreSettings = {
  name: 'My Store',
  address: '',
  contact: '',
  vatNumber: '',
  enableVat: true,
  vatPercentage: 15,
  thankYouMessage: 'Thank you for your business!',
  logoUrl: ''
};

const INITIAL_SUPPLIERS: Supplier[] = [];

const INITIAL_MODIFIERS: OrderModifier[] = [];

export class DB {
  private static load<T>(key: string, initial: T): T {
    const stored = localStorage.getItem(key);
    if (!stored) {
      localStorage.setItem(key, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(stored);
  }

  private static save(key: string, data: any) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  static getUsers(): User[] { return this.load('users', INITIAL_USERS); }
  static saveUsers(users: User[]) { this.save('users', users); }

  static getProducts(): Product[] { return this.load('products', INITIAL_PRODUCTS); }
  static saveProducts(products: Product[]) { this.save('products', products); }

  static getSuppliers(): Supplier[] { return this.load('suppliers', INITIAL_SUPPLIERS); }
  static saveSuppliers(suppliers: Supplier[]) { this.save('suppliers', suppliers); }

  static getModifiers(): OrderModifier[] { return this.load('modifiers', INITIAL_MODIFIERS); }
  static saveModifiers(modifiers: OrderModifier[]) { this.save('modifiers', modifiers); }

  static getTransactions(): Transaction[] { return this.load('transactions', []); }

  // Transaction Logic with Counters
  static addTransaction(tx: Transaction) {
    const list = this.getTransactions();

    // 1. Generate Invoice ID (Sequential Global)
    const lastInvId = parseInt(localStorage.getItem('lastInvoiceId') || '0');
    const newInvId = lastInvId + 1;
    localStorage.setItem('lastInvoiceId', newInvId.toString());
    tx.id = `INV-${newInvId.toString().padStart(5, '0')}`; // INV-00001

    // 2. Generate Daily Order Number (If Menu Items present)
    // Note: We generate an order number even for pending Call-in orders so kitchen can prep
    const hasMenuItems = tx.items.some(i => i.product.type === ItemType.MENU_ITEM);
    if (hasMenuItems) {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const lastOrderDate = localStorage.getItem('lastOrderDate');
      let dailyCount = parseInt(localStorage.getItem('dailyOrderCount') || '0');

      if (lastOrderDate !== today) {
        dailyCount = 0; // Reset if new day
        localStorage.setItem('lastOrderDate', today);
      }

      dailyCount++;
      localStorage.setItem('dailyOrderCount', dailyCount.toString());
      tx.dailyOrderNumber = dailyCount.toString().padStart(3, '0'); // 001
    }

    list.push(tx);
    this.save('transactions', list);

    // Update stock & sales count (Stock is reserved even for PENDING orders)
    const products = this.getProducts();
    tx.items.forEach(item => {
      const idx = products.findIndex(p => p.id === item.product.id);
      if (idx !== -1) {
        products[idx].stockLevel -= item.qty;
        products[idx].salesCount += item.qty;
      }
    });
    this.saveProducts(products);

    // Save Customer if details provided
    if (tx.customerPhone && tx.customerName) {
      this.saveCustomer({
        id: Date.now().toString(),
        name: tx.customerName,
        phone: tx.customerPhone
      });
    }

    return tx;
  }

  static completePendingTransaction(txId: string, paymentMethod: 'CASH' | 'CARD' | 'SPLIT', splitDetails?: { cash: number, card: number }) {
    const list = this.getTransactions();
    const index = list.findIndex(t => t.id === txId);
    if (index !== -1) {
      list[index].status = 'COMPLETED';
      list[index].paymentMethod = paymentMethod;
      list[index].splitDetails = splitDetails;
      this.save('transactions', list);
      return list[index];
    }
    return null;
  }

  static cancelPendingTransaction(txId: string) {
    const list = this.getTransactions();
    const index = list.findIndex(t => t.id === txId);
    if (index !== -1) {
      const tx = list[index];

      // Restore Stock
      const products = this.getProducts();
      tx.items.forEach(item => {
        const idx = products.findIndex(p => p.id === item.product.id);
        if (idx !== -1) {
          products[idx].stockLevel += item.qty;
          products[idx].salesCount -= item.qty;
        }
      });
      this.saveProducts(products);

      // Remove from list (or we could mark as VOIDED, but for pending, removing is cleaner)
      list.splice(index, 1);
      this.save('transactions', list);
    }
  }

  static getSettings(): StoreSettings { return this.load('settings', INITIAL_SETTINGS); }
  static saveSettings(settings: StoreSettings) { this.save('settings', settings); }

  static getCustomers(): Customer[] { return this.load('customers', []); }
  static saveCustomer(customer: Customer) {
    const customers = this.getCustomers();
    // Match strictly by phone number
    const idx = customers.findIndex(c => c.phone.replace(/\s/g, '') === customer.phone.replace(/\s/g, ''));
    if (idx !== -1) {
      // Update existing customer name
      customers[idx].name = customer.name;
    } else {
      customers.push(customer);
    }
    this.save('customers', customers);
  }

  static getCashUps(): CashUpReport[] { return this.load('cashups', []); }
  static saveCashUp(report: CashUpReport) {
    const list = this.getCashUps();
    list.push(report);
    this.save('cashups', list);
  }

  static exportData(): string {
    return JSON.stringify(localStorage);
  }

  static importData(json: string) {
    const data = JSON.parse(json);
    Object.keys(data).forEach(k => {
      localStorage.setItem(k, data[k]);
    });
    window.location.reload();
  }

  static reset() {
    localStorage.clear();
    window.location.reload();
  }
}
