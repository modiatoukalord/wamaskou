import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { staffData, scheduleData } from "@/lib/data";
import { PlusCircle } from "lucide-react";

export default function StaffPage() {
  const nextPayroll = staffData.reduce((sum, staff) => sum + staff.hourlyRate * 40, 0); // Assuming 40hr week

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-headline font-bold tracking-tight">Staff Management</h1>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Add Employee
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-headline">Employee List</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Contact</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffData.map((staff) => (
                  <TableRow key={staff.id}>
                    <TableCell className="font-medium">{staff.name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{staff.role}</Badge>
                    </TableCell>
                    <TableCell>
                        <div className="text-sm">{staff.email}</div>
                        <div className="text-xs text-muted-foreground">{staff.phone}</div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Payroll</CardTitle>
              <CardDescription>Summary for next pay period.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">${nextPayroll.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">Estimated for weekly pay cycle</p>
              <Button className="mt-4 w-full">Run Payroll</Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
          <CardHeader>
            <CardTitle className="font-headline">Upcoming Schedule</CardTitle>
            <CardDescription>Shifts for the next few days.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Shift</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {scheduleData.slice(0, 5).map((shift) => (
                  <TableRow key={shift.id}>
                    <TableCell>{new Date(shift.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</TableCell>
                    <TableCell className="font-medium">{shift.staffName}</TableCell>
                    <TableCell>{shift.startTime} - {shift.endTime}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
    </div>
  );
}
