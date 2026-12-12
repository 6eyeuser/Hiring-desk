import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '../../components/primitives/Button';
import { Input } from '../../components/primitives/Input';
import { Select } from '../../components/primitives/Select';
import { Textarea } from '../../components/primitives/Textarea';
import type { Job } from '../../api/types';
import { EMPLOYMENT_TYPES, JOB_STATUSES } from '../../lib/constants';

const schema = z.object({
  title: z.string().min(2, 'Give the role a title.'),
  department: z.string().min(2, 'Name the department.'),
  location: z.string().min(2, 'Add a location.'),
  employment_type: z.string(),
  status: z.string(),
  openings: z.coerce.number().min(1, 'At least one opening.'),
  required_skills: z.string(),
  description: z.string().optional(),
});

export type JobFormValues = z.infer<typeof schema>;

export function JobForm({
  job,
  onSubmit,
  submitting,
}: {
  job?: Job;
  onSubmit: (values: JobFormValues) => void;
  submitting: boolean;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<JobFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: job?.title ?? '',
      department: job?.department ?? '',
      location: job?.location ?? '',
      employment_type: job?.employment_type ?? 'full_time',
      status: job?.status ?? 'open',
      openings: job?.openings ?? 1,
      required_skills: job?.required_skills?.join(', ') ?? '',
      description: job?.description ?? '',
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="form-grid" noValidate>
      <Input label="Title" error={errors.title?.message} {...register('title')} />
      <Input label="Department" error={errors.department?.message} {...register('department')} />
      <Input label="Location" error={errors.location?.message} {...register('location')} />
      <Select
        label="Employment type"
        options={[...EMPLOYMENT_TYPES]}
        {...register('employment_type')}
      />
      <Select label="Status" options={[...JOB_STATUSES]} {...register('status')} />
      <Input
        label="Openings"
        type="number"
        min={1}
        error={errors.openings?.message}
        {...register('openings')}
      />
      <div className="full">
        <Input
          label="Required skills"
          placeholder="python, django, postgresql"
          {...register('required_skills')}
        />
      </div>
      <div className="full">
        <Textarea label="Description" {...register('description')} />
      </div>
      <div className="full row" style={{ justifyContent: 'flex-end' }}>
        <Button type="submit" variant="primary" loading={submitting}>
          Save job
        </Button>
      </div>
    </form>
  );
}
