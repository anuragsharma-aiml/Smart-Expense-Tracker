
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
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  const [authMode, setAuthMode] = useState('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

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

  // Check existing session
  useEffect(() => {
    let mounted = true

    async function getInitialSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!mounted) return

      if (error) {
        setAuthError(error.message)
      }

      setUser(data?.session?.user || null)
      setAuthLoading(false)
    }

    getInitialSession()

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
      setAuthError('')
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Login
  async function handleLogin(e) {
    e.preventDefault()

    setLoginLoading(true)
    setAuthError('')
    setAuthMessage('')

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    })

    if (error) {
      setAuthError(error.message)
    }

    setLoginLoading(false)
  }

  // Signup
  async function handleSignup(e) {
    e.preventDefault()

    setLoginLoading(true)
    setAuthError('')
    setAuthMessage('')

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim()
        }
      }
    })

    if (error) {
      setAuthError(error.message)
    } else if (data.session) {
      setAuthMessage('Account created successfully! Welcome to SpendWise.')
    } else {
      setAuthMessage(
        'Account created! Please check your email and confirm your account before logging in.'
      )
      setAuthMode('login')
    }

    setLoginLoading(false)
  }

  // Logout
  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      setError(error.message)
    }

    setTransactions([])
  }

  // Fetch user's transactions
  useEffect(() => {
    let active = true

    async function fetchTransactions() {
      if (!user) {
        setTransactions([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')

      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false })

      if (!active) return

      if (error) {
        setError(error.message)
      } else {
        setTransactions(data || [])
      }

      setLoading(false)
    }

    fetchTransactions()

    return () => {
      active = false
    }
  }, [user])

  // Financial calculations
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

  // Pie chart data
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

  // Monthly chart data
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

  // Add transaction
  async function handleSubmit(e) {
    e.preventDefault()

    if (!user) return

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
      date: form.date,
      user_id: user.id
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

  // Delete transaction
  async function deleteTransaction(id) {
    if (!window.confirm('Delete this transaction?')) return

    setError('')

    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)

    if (error) {
      setError(error.message)
      return
    }

    setTransactions(prev => prev.filter(item => item.id !== id))
  }

  // Currency format
  function formatMoney(amount) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(amount)
  }

  // Authentication loading
  if (authLoading) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-logo">₹</div>
          <h1>SpendWise</h1>
          <p className="auth-subtitle">Checking your account...</p>
        </div>
      </div>
    )
  }

  // Login and Signup
  if (!user) {
    return (
      <div className="auth-container">
        <div className="auth-card">

          <div className="auth-logo">₹</div>

          <h1>SpendWise</h1>
          <p className="auth-subtitle">Smart Expense Tracker</p>

          <div className="auth-heading">
            <h2>
              {authMode === 'login'
                ? 'Welcome Back!'
                : 'Create Account'}
            </h2>

            <p>
              {authMode === 'login'
                ? 'Login to manage your money.'
                : 'Create your account and start tracking.'}
            </p>
          </div>

          {authError && (
            <div className="auth-error">
              {authError}
            </div>
          )}

          {authMessage && (
            <div className="auth-message">
              {authMessage}
            </div>
          )}

          <form
            onSubmit={authMode === 'login' ? handleLogin : handleSignup}
          >
            {authMode === 'signup' && (
              <div className="auth-field">
                <label>Full Name</label>

                <input
                  type="text"
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="auth-field">
              <label>Email Address</label>

              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label>Password</label>

              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>

            <button
              className="auth-submit"
              type="submit"
              disabled={loginLoading}
            >
              {loginLoading
                ? 'Please wait...'
                : authMode === 'login'
                  ? 'Login to Dashboard →'
                  : 'Create Account →'}
            </button>
          </form>

          <div className="auth-toggle">
            {authMode === 'login'
              ? "Don't have an account?"
              : 'Already have an account?'}

            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'signup' : 'login')
                setAuthError('')
                setAuthMessage('')
              }}
            >
              {authMode === 'login' ? 'Create Account' : 'Login'}
            </button>
          </div>

          <div className="auth-footer">
            Secure Account · SpendWise
          </div>

        </div>
      </div>
    )
  }

  // Main Dashboard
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
            <small>{user.email}</small>
          </div>

          <div style={{
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap'
          }}>
            <button
              className="add-btn"
              onClick={() => setShowForm(true)}
            >
              + Add Transaction
            </button>

            <button
              className="delete-btn"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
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
                  setForm(prev => ({
                    ...prev,
                    title: e.target.value
                  }))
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
                  setForm(prev => ({
                    ...prev,
                    amount: e.target.value
                  }))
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
                    category: e.target.value === 'Income'
                      ? 'Salary'
                      : 'Food'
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
                  setForm(prev => ({
                    ...prev,
                    category: e.target.value
                  }))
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
                  setForm(prev => ({
                    ...prev,
                    date: e.target.value
                  }))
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
                    <b className={
                      item.type === 'Income' ? 'income' : 'expense'
                    }>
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

                      <Tooltip
                        formatter={value => formatMoney(value)}
                      />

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

                  <Tooltip
                    formatter={value => formatMoney(value)}
                  />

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
