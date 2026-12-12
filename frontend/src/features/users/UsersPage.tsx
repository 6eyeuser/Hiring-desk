import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';

import { createUser, listUsers, updateUser } from '../../api/admin';
import type { User } from '../../api/types';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { Input } from '../../components/primitives/Input';
import { Modal } from '../../components/primitives/Modal';
import { Select } from '../../components/primitives/Select';
import { useToast } from '../../components/primitives/Toast';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonTable } from '../../components/ui/Skeleton';

const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'recruiter', label: 'Recruiter' },
  { value: 'viewer', label: 'Viewer' },
];

export default function UsersPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const users = useQuery({ queryKey: ['users'], queryFn: listUsers });

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      notify('User created.');
      setCreating(false);
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: number; role: string }) =>
      updateUser(id, { role: role as User['role'] }),
    onSuccess: () => {
      notify('Role updated.');
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Users</h1>
          <p>Roles decide what each person can read and change.</p>
        </div>
        <Button variant="primary" onClick={() => setCreating(true)}>
          <Plus size={15} /> New user
        </Button>
      </header>

      <Card className="card">
        {users.isLoading ? (
          <SkeletonTable rows={4} />
        ) : users.isError ? (
          <ErrorState message={(users.error as Error).message} onRetry={() => void users.refetch()} />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                {users.data?.results.map((user: User) => (
                  <tr key={user.id}>
                    <td className="strong">{user.full_name}</td>
                    <td>{user.email}</td>
                    <td>
                      <Select
                        aria-label={`Role for ${user.full_name}`}
                        value={user.role}
                        onChange={(event) => roleMutation.mutate({ id: user.id, role: event.target.value })}
                        options={ROLES}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={creating} title="New user" onClose={() => setCreating(false)}>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            createMutation.mutate({
              full_name: String(form.get('full_name')),
              email: String(form.get('email')),
              role: String(form.get('role')),
              password: String(form.get('password')),
            });
          }}
        >
          <Input label="Full name" name="full_name" required />
          <Input label="Email" name="email" type="email" required />
          <Select label="Role" name="role" options={ROLES} />
          <Input label="Temporary password" name="password" type="password" minLength={8} required />
          <div className="full row" style={{ justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" loading={createMutation.isPending}>
              Create user
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
