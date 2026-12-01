'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

import type { Expense, HouseholdMember } from '../../common/types';

import {
  getCurrentMonth,
  getMonthKey,
  formatMonth,
} from '../../common/utils/date';

import { formatMoney } from '../../common/utils/format';
import {
  calculateBreakdown,
  getExpenseMemberLabel,
} from '../../common/utils/expense';

import { EmptyState } from '../../components/atoms/EmptyState';
import { MonthCard } from '../../components/molecules/MonthCard';
import { MemberSummary } from '../../components/molecules/MemberSummary';
import { ExpenseRow } from '../../components/molecules/ExpenseRow';
import { SectionHeading } from '../../components/molecules/SectionHeading';
import { ConfirmDialog } from '../../components/molecules/ConfirmDialog';

interface Props {
  expenses: Expense[];
  members: HouseholdMember[];
  memberIdFilter?: string | null;
  onClearFilter?: () => void;

  onDeleteMonth: (month: string) => Promise<void>;

  onUpdateExpense: (
    id: string,
    changes: { item: string; amount: number }
  ) => Promise<void>;

  onDeleteExpense: (id: string) => Promise<void>;
}

export function HistoryView({
  expenses,
  members,
  memberIdFilter,
  onClearFilter,
  onDeleteMonth,
  onUpdateExpense,
  onDeleteExpense,
}: Props) {
  const currentMonth = getCurrentMonth();
  
  // If memberIdFilter is set, automatically show current month with filter
  const [selectedMonth, setSelectedMonth] = useState<string | null>(
    memberIdFilter ? currentMonth : null
  );
  const [deletingMonth, setDeletingMonth] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Helper to check if an expense involves a specific member
  const isExpenseForMember = useMemo(
    () => (expense: Expense): boolean => {
      if (!memberIdFilter) return true;
      // Common expenses involve all members
      // if (expense.is_common) return true;
      // Check if member_ids includes the selected member
      return expense.member_ids.includes(memberIdFilter);
    },
    [memberIdFilter]
  );

  const months = useMemo(
    () =>
      Array.from(
        new Set([
          getCurrentMonth(),
          ...expenses.map((expense) => getMonthKey(expense.expense_date)),
        ])
      ).sort((a, b) => b.localeCompare(a)),
    [expenses]
  );

  async function confirmDeleteMonth() {
    if (!deletingMonth) return;

    setBusy(true);
    setDeleteError('');

    try {
      await onDeleteMonth(deletingMonth);

      setDeletingMonth(null);
      setSelectedMonth(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : 'Unable to delete month.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (selectedMonth) {
    const monthExpenses = expenses.filter(
      (expense) => getMonthKey(expense.expense_date) === selectedMonth
    );
    
    const filteredExpenses = monthExpenses.filter(isExpenseForMember);

    const total = filteredExpenses.reduce(
      (sum, expense) => sum + Number(expense.amount),
      0
    );

    const breakdown = calculateBreakdown(filteredExpenses, members);

    const memberName = memberIdFilter 
      ? members.find((m) => m.id === memberIdFilter)?.display_name
      : null;

    return (
      <>
        <div className="page-heading">
          <div>
            <span className="eyebrow">MONTHLY DETAILS</span>
            <h1>{formatMonth(selectedMonth)}</h1>
            {memberName && <small>Filtered by: {memberName}</small>}
          </div>

          <button
            className="icon-button"
            onClick={() => {
              if (memberIdFilter && onClearFilter) {
                onClearFilter();
              }
              setSelectedMonth(null);
            }}
            aria-label="Back"
          >
            <ArrowLeft size={18} />
          </button>
        </div>

        <section className="total-card compact-total">
          <span>Total expense</span>
          <strong>{formatMoney(total)}</strong>
          <small>{filteredExpenses.length} transactions</small>
        </section>

        <SectionHeading title="Member breakdown" />

        {members.length ? (
          <MemberSummary rows={breakdown} />
        ) : (
          <EmptyState title="No household members" />
        )}

        <SectionHeading title="All expenses" />

        {filteredExpenses.length ? (
          <div className="expense-list">
            {filteredExpenses.map((expense) => (
              <ExpenseRow
                key={expense.id}
                expense={expense}
                memberLabel={getExpenseMemberLabel(expense, members)}
                onUpdate={onUpdateExpense}
                onDelete={onDeleteExpense}
              />
            ))}
          </div>
        ) : (
          <EmptyState title="No expenses for this member" />
        )}
      </>
    );
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR RECORDS</span>
          <h1>History</h1>
          {memberIdFilter && (
            <button
              className="filter-chip"
              onClick={onClearFilter}
            >
              Clear filter
            </button>
          )}
        </div>

        <span className="month-chip">
          {months.length} months
        </span>
      </div>

      <p className="muted history-intro">
        {memberIdFilter 
          ? 'Choose a month to see filtered expenses and total.'
          : 'Choose a month to see its expenses and total.'}
      </p>

      {months.length ? (
        <div className="month-list">
          {months.map((month) => {
            const list = expenses.filter(
              (expense) => getMonthKey(expense.expense_date) === month
            );
            
            const filteredList = list.filter(isExpenseForMember);

            const monthTotal = filteredList.reduce(
              (sum, expense) => sum + Number(expense.amount),
              0
            );

            return (
              <MonthCard
                key={month}
                month={month}
                count={filteredList.length}
                total={monthTotal}
                onOpen={() => setSelectedMonth(month)}
                onDelete={() => {
                  setDeleteError('');
                  setDeletingMonth(month);
                }}
              />
            );
          })}
        </div>
      ) : (
        <EmptyState />
      )}

      {deletingMonth && (
        <ConfirmDialog
          title={`Delete ${formatMonth(deletingMonth)}?`}
          description="All expenses from this month will be permanently deleted for everyone using this household tracker."
          confirmLabel="Delete month"
          busy={busy}
          error={deleteError}
          onCancel={() => setDeletingMonth(null)}
          onConfirm={confirmDeleteMonth}
        />
      )}
    </>
  );
}
