# Student Expense Tracker (UniLedger)

A responsive personal finance web application designed for college and university students. Built with **HTML5**, **CSS3**, **Vanilla JavaScript**, **Chart.js**, **Font Awesome**, and browser **LocalStorage**—with zero backend or framework dependencies.

## Features

- **Demo Authentication (`login.html`, `register.html`)**: Client-side LocalStorage account registration, sign-in, validation, and 1-click Demo Student access (`alex@university.edu` / `Student@123`). *(For demonstration only; not production authentication.)*
- **Financial Dashboard (`dashboard.html`)**: Dynamic Total Balance, Total Income, Total Expenses, Monthly Budget progress, automatic 80%/100% budget alert banners, recent transactions, and Chart.js visualizations.
- **Add & Manage Transactions (`add-transaction.html`, `transactions.html`)**: Log Income and Expenses with dynamic category switching, student quick-fill presets, live balance/budget impact preview, search, multi-filters (type, category, month), sorting, modal editing, and confirmed deletion.
- **Monthly Budgets (`budget.html`)**: Configure overall monthly budget and per-category spending limits with real-time progress bars and 80%/100% warning badges.
- **Reports & Analytics (`reports.html`)**: Category-wise Expenses (Pie Chart), Monthly Expenses Trend (Bar Chart), Income vs Expenses (Doughnut Chart), highest spending category summary, savings rate, and CSV export.
- **Settings (`settings.html`)**: Update display name, switch currency (`INR ₹` default, `USD`, `EUR`, `GBP`, `CAD`, `AUD`), toggle Light/Dark theme, reset sample data, clear all transactions, and logout.

## How to Run

### Option 1: Open with a Local Static Server (Recommended)
From inside the `student-expense-tracker/` directory, start any static server, for example:

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080/index.html](http://localhost:8080/index.html) (or `dashboard.html`) in your browser.

### Option 2: Open Directly in Browser
Open `student-expense-tracker/index.html` directly in any modern browser (Chrome, Firefox, Safari, Edge). Note that internet access is needed to load Google Fonts, Font Awesome, and Chart.js from CDNs.

## Project Structure

```text
student-expense-tracker/
├── index.html
├── login.html
├── register.html
├── dashboard.html
├── transactions.html
├── add-transaction.html
├── budget.html
├── reports.html
├── settings.html
├── README.md
├── css/
│   └── style.css
├── js/
│   ├── auth.js
│   ├── data.js
│   ├── dashboard.js
│   ├── transactions.js
│   ├── budget.js
│   ├── reports.js
│   └── settings.js
└── assets/
    └── icons/
        ├── favicon.svg
        └── logo.svg
```
