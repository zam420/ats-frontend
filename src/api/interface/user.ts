declare namespace User {
  interface UserInfo {
    id: string
    name: string
    join_data: string
    email: string
    password: string
    permissions: string[]
    phone: string
    roles: string[] | number[]
    status: number
    type: number
    invitation_pending?: boolean
  }

  interface EmailUser {
    id: number
    name: string
    email: string
  }

  interface ManagementUser {
    id: string
    name: string
    first_name: string | null
    last_name: string | null
    email: string
    role: string | null
    join_date: string | null
    invitation_pending: boolean
    locked: boolean
    deactivated: boolean
    lock_reason: string | null
  }

  interface UserSetting {
    type: number
    settings: any
  }
}
export default User
