import db from '../app/db';

/**
 * Core Trading Logic Service
 * Handles position tracking and profit calculations using Weighted Average Price.
 */

export interface Trade {
  id?: number;
  product_id: number;
  type: 'BUY' | 'SELL';
  price: number;
  quantity: number;
  date?: string;
}

export interface Position {
  product_id: number;
  total_quantity: number;
  average_price: number;
}

/**
 * Record a new trade and update the position.
 */
export const recordTrade = (trade: Trade) => {
  try {
    db.withTransactionSync(() => {
      // 1. Insert the trade
      db.runSync(
        'INSERT INTO trades (product_id, type, price, quantity) VALUES (?, ?, ?, ?)',
        [trade.product_id, trade.type, trade.price, trade.quantity]
      );

      // 2. Fetch current position
      const pos = db.getFirstSync(
        'SELECT * FROM positions WHERE product_id = ?',
        [trade.product_id]
      ) as Position | null;

      let newQty = pos ? pos.total_quantity : 0;
      let newAvgPrice = pos ? pos.average_price : 0;
      let realizedProfit = 0;

      if (trade.type === 'BUY') {
        // Weighted Average Price Calculation:
        // (Old Qty * Old Avg + New Qty * New Price) / (Old Qty + New Qty)
        const totalCost = (newQty * newAvgPrice) + (trade.quantity * trade.price);
        newQty += trade.quantity;
        newAvgPrice = newQty > 0 ? totalCost / newQty : 0;
      } else {
        // SELL Logic:
        // Profit = (Sell Price - Avg Purchase Price) * Quantity Sold
        if (newQty < trade.quantity) {
          throw new Error('Insufficient quantity to sell');
        }
        realizedProfit = (trade.price - newAvgPrice) * trade.quantity;
        newQty -= trade.quantity;
        // Average Price remains the same on SELL
      }

      // 3. Update Position table
      if (pos) {
        db.runSync(
          'UPDATE positions SET total_quantity = ?, average_price = ? WHERE product_id = ?',
          [newQty, newAvgPrice, trade.product_id]
        );
      } else {
        db.runSync(
          'INSERT INTO positions (product_id, total_quantity, average_price) VALUES (?, ?, ?)',
          [trade.product_id, newQty, newAvgPrice]
        );
      }

      // 4. Update product stock for compatibility with legacy systems
      db.runSync(
        'UPDATE products SET current_stock = ?, unit_cost = ? WHERE id = ?',
        [newQty, newAvgPrice, trade.product_id]
      );
    });
    return true;
  } catch (error) {
    console.error("TRADE_RECORD_FAILURE", error);
    throw error;
  }
};

/**
 * Calculate Unrealized Profit for a product based on a current market price.
 */
export const calculateUnrealizedProfit = (productId: number, currentMarketPrice: number) => {
  const pos = db.getFirstSync(
    'SELECT * FROM positions WHERE product_id = ?',
    [productId]
  ) as Position | null;

  if (!pos || pos.total_quantity <= 0) return 0;
  return (currentMarketPrice - pos.average_price) * pos.total_quantity;
};

/**
 * Get overall summary of investment and value.
 */
export const getPortfolioSummary = () => {
  const positions = db.getAllSync(`
    SELECT p.id, p.name, pos.total_quantity, pos.average_price, p.base_price as market_price
    FROM positions pos
    JOIN products p ON pos.product_id = p.id
    WHERE pos.total_quantity > 0
  `) as any[];

  let totalInvestment = 0;
  let currentValue = 0;

  positions.forEach(p => {
    totalInvestment += p.total_quantity * p.average_price;
    currentValue += p.total_quantity * p.market_price;
  });

  return {
    totalInvestment,
    currentValue,
    totalProfit: currentValue - totalInvestment
  };
};
