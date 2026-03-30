export interface User {
    id: string;
    name: string;
    phone: string;
    membership_number: string;
    emergency_phone: string;
    email: string;
    governorate: string;
    status: 'pending' | 'approved';
    channel_id: string | null;
    role: 'user' | 'admin';
    is_banned: number;
    personal_photo_url?: string;
    lat?: number;
    lng?: number;
    [key: string]: any;
}

export interface Channel {
    id: string;
    name: string;
    governorate: string;
    agora_app_id?: string;
    lat?: number;
    lng?: number;
}

export interface Location {
    id: string;
    name: string;
    lat: number;
    lng: number;
    type: string;
}

export interface Message {
    id: string;
    user_id: string;
    content: string;
    sent_at: string;
}

export interface Post {
    id: string;
    user_id: string;
    user_name: string;
    user_image: string;
    content: string;
    image: string;
    created_at: string;
}
