
import { useEffect, useState } from 'react'
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid
} from 'recharts'

import { supabase } from './supabase'
import './App.css'

const categories = [
  'Food',
  'Shopping',
  'Travel',
  'Bills',
  'Entertainment',
  'Education',
  'Health',
  'Salary',
  'Other'
]

const COLORS = [
  '#6366f1',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#64748b'
]

function App() {
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter] = useState('All')
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    title: '',
    amount: '',
    type: 'Expense',
    category: 'Food',
    date: new Date().toISOString().slice(0, 10)
  })

  // Load transactions from Supabase
  useEffect(() => {
    async function fetchTransactions() {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .order('date', { ascending: false })

      if (error) {
        setError(error.message)
      } else {
        setTransactions(data || [])
      }

      setLoading(false)
    }

    fetchTransactions()
  }, [])

  const income = transactions
    .filter(item => item.type === 'Income')
    .reduce((sum, item) => sum + Number(item.amount), 0)

  const expenses = transactions
    .filter(item => item.type === 'Expense')
    .reduce((sum, item) => sum + Number(item.amount), 0)

  const balance = income - expenses

  const filteredTransactions = transactions.filter(item =>
    filter === 'All' || item.type === filter
  )

  const expenseData = categories
    .filter(category => category !== 'Salary')
    .map(category => ({
      name: category,
      value: transactions
        .filter(item =>
          item.type === 'Expense' && item.category === category
        )
        .reduce((sum, item) => sum + Number(item.amount), 0)
    }))
    .filter(item => item.value > 0)

  const monthlyData = Array.from({ length: 12 }, (_, index) => {
    const monthExpenses = transactions
      .filter(item => {
        if (item.type !== 'Expense' || !item.date) return false

        const date = new Date(item.date + 'T00:00:00')

        return (
          !Number.isNaN(date.getTime()) &&
          date.getMonth() === index &&
          date.getFullYear() === new Date().getFullYear()
        )
      })
      .reduce((sum, item) => sum + Number(item.amount), 0)

    return {
      month: new Date(2000, index, 1).toLocaleString('en-IN', {
        month: 'short'
      }),
      expense: monthExpenses
    }
  })

  // Add transaction to Supabase
  async function handleSubmit(e) {
    e.preventDefault()

    if (!form.title.trim() || Number(form.amount) <= 0) {
      alert('Please enter valid transaction details.')
      return
    }

    setSaving(true)
    setError('')

    const newTransaction = {
      title: form.title.trim(),
      amount: Number(form.amount),
      type: form.type,
      category: form.category,
      date: form.date
    }

    const { data, error } = await supabase
      .from('transactions')
      .insert([newTransaction])
      .select()
      .single()

    if (error) {
      setError(error.message)
      setSaving(false)
      return
    }

    setTransactions(prev => [data, ...prev])

    setForm({
      title: '',
      amount: '',
      type: 'Expense',
      category: 'Food',
      date: new Date().toISOString().slice(0, 10)
    })

    setShowForm(false)
    setSaving(false)
  }

  // Delete transaction from Supabase
  async function deleteTransaction(id) {
    if (!window.confirm('Delete this transaction?')) return

    setError('')

    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)

    if (error) {
      setError(error.message)
      return
    }

    setTransactions(prev => prev.filter(item => item.id !== id))
  }

  function formatMoney(amount) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(amount)
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>₹ SpendWise</h2>

        <nav>
          <a className="active" href="#dashboard">Dashboard</a>
          <a href="#transactions">Transactions</a>
          <a href="#analytics">Analytics</a>
        </nav>

        <div className="sidebar-bottom">
          <p>Smart Expense Tracker</p>
          <small>Manage your money wisely.</small>
        </div>
      </aside>

      <main className="main-content" id="dashboard">
        <header className="topbar">
          <div>
            <h1>Dashboard</h1>
            <p>Welcome back! Here's your financial overview.</p>
          </div>

          <button
            className="add-btn"
            onClick={() => setShowForm(true)}
          >
            + Add Transaction
          </button>
        </header>

        {error && (
          <div className="panel">
            <p style={{ color: '#ef4444' }}>
              Database Error: {error}
            </p>
          </div>
        )}

        <section className="summary-grid">
          <div className="summary-card">
            <p>Total Balance</p>
            <h2>{formatMoney(balance)}</h2>
            <span>Available balance</span>
          </div>

          <div className="summary-card">
            <p>Total Income</p>
            <h2>{formatMoney(income)}</h2>
            <span>All recorded income</span>
          </div>

          <div className="summary-card">
            <p>Total Expenses</p>
            <h2>{formatMoney(expenses)}</h2>
            <span>All recorded expenses</span>
          </div>
        </section>

        {showForm && (
          <section className="panel form-panel">
            <div className="form-heading">
              <h3>Add New Transaction</h3>
              <button
                className="close-btn"
                type="button"
                onClick={() => setShowForm(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Transaction Name</label>
              <input
                type="text"
                placeholder="e.g. Grocery Shopping"
                value={form.title}
                onChange={e =>
                  setForm(prev => ({ ...prev, title: e.target.value }))
                }
                required
              />

              <label>Amount (₹)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Enter amount"
                value={form.amount}
                onChange={e =>
                  setForm(prev => ({ ...prev, amount: e.target.value }))
                }
                required
              />

              <label>Transaction Type</label>
              <select
                value={form.type}
                onChange={e =>
                  setForm(prev => ({
                    ...prev,
                    type: e.target.value,
                    category: e.target.value === 'Income' ? 'Salary' : 'Food'
                  }))
                }
              >
                <option>Expense</option>
                <option>Income</option>
              </select>

              <label>Category</label>
              <select
                value={form.category}
                onChange={e =>
                  setForm(prev => ({ ...prev, category: e.target.value }))
                }
              >
                {categories
                  .filter(category => {
                    if (form.type === 'Income') {
                      return ['Salary', 'Other'].includes(category)
                    }
                    return category !== 'Salary'
                  })
                  .map(category => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
              </select>

              <label>Date</label>
              <input
                type="date"
                value={form.date}
                onChange={e =>
                  setForm(prev => ({ ...prev, date: e.target.value }))
                }
                required
              />

              <button
                className="add-btn submit-btn"
                type="submit"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Transaction'}
              </button>
            </form>
          </section>
        )}

        <section className="content-grid">
          <div className="panel" id="transactions">
            <div className="transaction-heading">
              <h3>Recent Transactions</h3>

              <select
                value={filter}
                onChange={e => setFilter(e.target.value)}
              >
                <option>All</option>
                <option>Income</option>
                <option>Expense</option>
              </select>
            </div>

            {loading ? (
              <div className="empty-state">
                <p>Loading transactions...</p>
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="empty-state">
                <h3>No Transactions Yet</h3>
                <p>Add your first income or expense to get started.</p>
              </div>
            ) : (
              filteredTransactions.map(item => (
                <div className="transaction" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.category} • {item.date}</p>
                  </div>

                  <div className="transaction-actions">
                    <b className={item.type === 'Income' ? 'income' : 'expense'}>
                      {item.type === 'Income' ? '+' : '-'}
                      {formatMoney(item.amount)}
                    </b>

                    <button
                      className="delete-btn"
                      onClick={() => deleteTransaction(item.id)}
                      title="Delete transaction"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="panel" id="analytics">
            <h3>Expense Analytics</h3>

            {expenseData.length === 0 ? (
              <div className="empty-state">
                <p>No expenses to display. Add an expense first.</p>
              </div>
            ) : (
              <>
                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={90}
                        innerRadius={48}
                        paddingAngle={3}
                        label
                      >
                        {expenseData.map((entry, index) => (
                          <Cell
                            key={entry.name}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Pie>

                      <Tooltip formatter={value => formatMoney(value)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <p className="chart-note">
                  Total Spent: <strong>{formatMoney(expenses)}</strong>
                </p>
              </>
            )}
          </div>

          <div className="panel">
            <h3>Monthly Expense Report</h3>

            <div style={{ width: '100%', height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={value => formatMoney(value)} />
                  <Bar
                    dataKey="expense"
                    fill="#6366f1"
                    name="Expenses"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <p className="chart-note">
              Monthly comparison of your expenses for {new Date().getFullYear()}
            </p>
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
