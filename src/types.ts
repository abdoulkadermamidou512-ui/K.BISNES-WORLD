export type Language = 'fr' | 'en';
export type ThemeMode = 'dark' | 'light';

export type UserRole =
  | 'client'
  | 'vendeur'
  | 'prestataire'
  | 'etudiant'
  | 'entreprise'
  | 'admin';

export type AppView =
  | 'home'
  | 'market'
  | 'ai'
  | 'services'
  | 'academy'
  | 'business'
  | 'social'
  | 'pay'
  | 'delivery'
  | 'auth'
  | 'dashboard'
  | 'admin';

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  country: string;
  language: Language;
  avatar_url: string;
  business_name: string;
  bio: string;
  pro_verification_status: 'none' | 'pending' | 'verified' | 'rejected';
  subscription_tier: string;
}

export interface PlatformSummary {
  counts: {
    users: number;
    products: number;
    services: number;
    courses: number;
    shops: number;
    posts: number;
    orders: number;
    hasAdmin: boolean;
  };
  pricing: Record<string, string>;
}

export interface Product {
  id: number;
  seller_id: number;
  shop_id: number | null;
  title: string;
  description: string;
  price: number;
  currency: string;
  category: string;
  country: string;
  stock: number;
  image_url: string;
  status: string;
  seller_name: string;
  seller_business?: string;
  pro_verification_status?: string;
  shop_name?: string;
  created_at: string;
}

export interface Shop {
  id: number;
  owner_id: number;
  name: string;
  country: string;
  category: string;
  description: string;
  verified: number;
  owner_name?: string;
  pro_verification_status?: string;
  created_at: string;
}

export interface ServiceOffer {
  id: number;
  provider_id: number;
  title: string;
  specialty: string;
  description: string;
  starting_price: number;
  currency: string;
  delivery_days: number;
  country: string;
  image_url: string;
  provider_name: string;
  provider_business?: string;
  pro_verification_status?: string;
  created_at: string;
}

export interface Course {
  id: number;
  title_fr: string;
  title_en: string;
  category: string;
  level: string;
  duration_hours: number;
  description_fr: string;
  description_en: string;
  lesson_content_fr: string;
  lesson_content_en: string;
  quiz_question_fr: string;
  quiz_question_en: string;
  quiz_options: string[];
  price: number;
  image_url: string;
  enrollment: {
    id: number;
    score: number;
    passed: number;
    certificate_code: string;
    completed_at: string;
  } | null;
}

export interface SocialPost {
  id: number;
  author_id: number;
  content: string;
  media_url: string;
  media_type: string;
  status: string;
  created_at: string;
  author_name: string;
  author_role: string;
  author_country: string;
  author_verified: string;
  author_avatar: string;
  likes_count: number;
  comments_count: number;
  liked_by_me: boolean;
  following_author: boolean;
  comments: Array<{
    id: number;
    author_name: string;
    content: string;
    created_at: string;
  }>;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  user_id: number;
  order_id: number | null;
  kind: string;
  description: string;
  subtotal: number;
  platform_fee: number;
  total: number;
  currency: string;
  payment_status: string;
  provider_notice: string;
  created_at: string;
  user_name?: string;
  user_email?: string;
}

export interface Shipment {
  id: number;
  order_id: number;
  tracking_code: string;
  carrier_name: string;
  status: 'preparing' | 'in_transit' | 'out_for_delivery' | 'delivered';
  destination_country: string;
  destination_address: string;
  notes: string;
  updated_at: string;
  product_title: string;
  buyer_name?: string;
  seller_name?: string;
  buyer_id?: number;
  seller_id?: number;
}
