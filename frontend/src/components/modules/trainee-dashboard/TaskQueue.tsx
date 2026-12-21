"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Card, Tabs } from "@/components/ui/Primitives";
import { DataTable } from "@/components/ui/DataTable";
import type { Column } from "@/components/ui/DataTable";
import { formatDate } from "@/lib/format";
import type { TraineeDashboardData } from "./types";

type Task = TraineeDashboardData["task_queue"][number];

const columns: Column<Task>[] = [
  {
    key: "title",
    label: "Activity / Assessment",
    render: (task) => (
      <span className="flex flex-col">
        <span className="font-medium text-ink">{task.title}</span>
        <span className="text-xs text-muted">{[task.code ?? task.type, task.context].filter(Boolean).join(" · ")}</span>
      </span>
    ),
  },
  {
    key: "type",
    label: "Type",
    render: (task) => <span className="capitalize">{task.type}</span>,
  },
  {
    key: "due_date",
    label: "Due Date",
    render: (task) => <span className="tabular-nums">{task.due_date ? formatDate(task.due_date) : "—"}</span>,
  },
  {
    key: "status",
    label: "Status",
    render: (task) =>
      task.status === "completed" ? (
        <Badge status="completed" icon="check">Completed</Badge>
      ) : task.status === "in_progress" ? (
        <Badge status="in_progress" icon="clock">In Progress</Badge>
      ) : task.status === "due_soon" ? (
        <Badge status="pending" icon="clock">Due Soon</Badge>
      ) : (
        <Badge status="pending">{task.status.replace(/_/g, " ")}</Badge>
      ),
  },
  {
    key: "action",
    label: "Action",
    className: "text-right",
    render: (task) => (
      <Link href={task.href} className="text-xs font-semibold text-brand-dark hover:underline">
        {task.action}
      </Link>
    ),
  },
];

export function TaskQueue({ tasks }: { tasks: Task[] }) {
  const [filter, setFilter] = useState("all");

  const filtered = tasks.filter((task) => {
    if (filter === "in_progress") return task.status === "in_progress";
    if (filter === "due_soon") return task.status === "due_soon";
    return true;
  });

  return (
    <Card
      title="Onboarding Task Queue"
      description="Upcoming activities, scheduled assessments, and mentor sign-offs"
      pad={false}
    >
      <div className="px-4 pt-2 sm:px-5">
        <Tabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: "all", label: "All Tasks", count: tasks.length },
            { value: "in_progress", label: "In Progress", count: tasks.filter((t) => t.status === "in_progress").length },
            { value: "due_soon", label: "Due Soon", count: tasks.filter((t) => t.status === "due_soon").length },
          ]}
        />
      </div>
      <div className="p-4 sm:p-5">
        <DataTable
          columns={columns}
          rows={filtered}
          emptyTitle="No tasks in this view"
          emptyDescription="Tasks will appear here as they are scheduled."
        />
      </div>
    </Card>
  );
}
