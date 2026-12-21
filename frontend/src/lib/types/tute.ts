export interface Tute {
  id: string
  title: string
  description: string | null
  drive_link: string
  grade_id: number
  unit_number: string
  unit_title: string
  created_by: string | null
  created_at: string
  grade_name?: string
}

export interface CreateTuteInput {
  title: string
  description?: string | null
  drive_link: string
  grade_id: number
  unit_number: string
  unit_title: string
}

export type UpdateTuteInput = Partial<CreateTuteInput>
