export type DocumentType =
  | 'zivotopis'
  | 'motivacijsko_pismo'
  | 'domovnica'
  | 'rodni_list'
  | 'osobna_iskaznica'
  | 'diploma'
  | 'svjedodzba'
  | 'potvrda_o_nekaznjivosti'
  | 'potvrda_radnog_staza'
  | 'elektronicki_zapis_hzmo'
  | 'certifikat_jezika'
  | 'vozacka_dozvola'
  | 'uvjerenje_o_zdravlju'
  | 'preporuka'
  | 'izjava'
  | 'ostalo';

export type StatusPlacanja = 'unpaid' | 'paid';
export type StatusSlanja = 'u_obradi' | 'poslano' | 'uruceno';
export type AuditAction = 'view' | 'print' | 'delete' | 'download';
export type VrstaUgovoraAlert = 'Odredjeno' | 'Neodredjeno' | 'Strucno osposobljavanje';

export interface User {
  id: string;
  email: string;
  ime: string;
  prezime: string;
  adresa_posiljatelja: string | null;
  oib: string | null;
  is_admin: boolean;
  created_at: string;
}

export interface Contest {
  id: string;
  naslov: string;
  institucija: string;
  adresa_primatelja: string;
  rok_prijave: string | null;
  izvor_link: string | null;
  nn_broj: string | null;
  dokumenti_zahtjevi: string | null;
  uvjeti: string | null;
  odjel: string | null;
  radno_mjesto: string | null;
  tekst_natjecaja: string | null;
  napomena_kuverte: string | null;
  lokacija: string | null;
  vrsta_ugovora: string | null;
  izvor: string;
  aktivan: boolean;
  created_at: string;
}

export interface Application {
  id: string;
  user_id: string;
  contest_id: string;
  status_placanja: StatusPlacanja;
  status_slanja: StatusSlanja;
  tracking_code: string | null;
  stripe_session_id: string | null;
  stripe_payment_intent: string | null;
  final_pdf_path: string | null;
  created_at: string;
  paid_at: string | null;
  sent_at: string | null;
  uruceno_at: string | null;
  deleted_at: string | null;
}

export interface Document {
  id: string;
  application_id: string;
  storage_path: string;
  document_type: DocumentType;
  redoslijed_ispisa: number;
  naziv_datoteke: string | null;
  velicina_bytes: number | null;
  page_count: number;
  created_at: string;
  deleted_at: string | null;
}

export type AlertChannel = 'email' | 'sms' | 'both';

export interface ContestAlert {
  id: string;
  user_id: string;
  lokacija: string | null;
  vrsta_ugovora: string | null;
  kljucne_rijeci: string | null;
  channel: AlertChannel;
  institucija: string | null;
  aktivan: boolean;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_id: string | null;
  action: AuditAction;
  application_id: string | null;
  ip_address: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export type Database = {
  public: {
    Tables: {
      users: {
        Row: User;
        Insert: {
          id: string;
          email: string;
          ime?: string;
          prezime?: string;
          adresa_posiljatelja?: string | null;
          oib?: string | null;
          is_admin?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          ime?: string;
          prezime?: string;
          adresa_posiljatelja?: string | null;
          oib?: string | null;
          is_admin?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      contests: {
        Row: Contest;
        Insert: {
          id?: string;
          naslov: string;
          institucija: string;
          adresa_primatelja: string;
          rok_prijave?: string | null;
          izvor_link?: string | null;
          nn_broj?: string | null;
          dokumenti_zahtjevi?: string | null;
          uvjeti?: string | null;
          odjel?: string | null;
          radno_mjesto?: string | null;
          tekst_natjecaja?: string | null;
          napomena_kuverte?: string | null;
          lokacija?: string | null;
          vrsta_ugovora?: string | null;
          aktivan?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          naslov?: string;
          institucija?: string;
          adresa_primatelja?: string;
          rok_prijave?: string | null;
          izvor_link?: string | null;
          nn_broj?: string | null;
          dokumenti_zahtjevi?: string | null;
          uvjeti?: string | null;
          odjel?: string | null;
          radno_mjesto?: string | null;
          tekst_natjecaja?: string | null;
          napomena_kuverte?: string | null;
          lokacija?: string | null;
          vrsta_ugovora?: string | null;
          aktivan?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      applications: {
        Row: Application;
        Insert: {
          id?: string;
          user_id: string;
          contest_id: string;
          status_placanja?: StatusPlacanja;
          status_slanja?: StatusSlanja;
          tracking_code?: string | null;
          stripe_session_id?: string | null;
          stripe_payment_intent?: string | null;
          final_pdf_path?: string | null;
          created_at?: string;
          paid_at?: string | null;
          sent_at?: string | null;
          uruceno_at?: string | null;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          contest_id?: string;
          status_placanja?: StatusPlacanja;
          status_slanja?: StatusSlanja;
          tracking_code?: string | null;
          stripe_session_id?: string | null;
          stripe_payment_intent?: string | null;
          final_pdf_path?: string | null;
          created_at?: string;
          paid_at?: string | null;
          sent_at?: string | null;
          uruceno_at?: string | null;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      documents: {
        Row: Document;
        Insert: {
          id?: string;
          application_id: string;
          storage_path: string;
          document_type: DocumentType;
          redoslijed_ispisa?: number;
          naziv_datoteke?: string | null;
          velicina_bytes?: number | null;
          page_count?: number;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          application_id?: string;
          storage_path?: string;
          document_type?: DocumentType;
          redoslijed_ispisa?: number;
          naziv_datoteke?: string | null;
          velicina_bytes?: number | null;
          page_count?: number;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      contest_alerts: {
        Row: ContestAlert;
        Insert: {
          id?: string;
          user_id: string;
          lokacija?: string | null;
          vrsta_ugovora?: string | null;
          kljucne_rijeci?: string | null;
          channel?: AlertChannel;
          institucija?: string | null;
          aktivan?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          lokacija?: string | null;
          vrsta_ugovora?: string | null;
          kljucne_rijeci?: string | null;
          channel?: AlertChannel;
          institucija?: string | null;
          aktivan?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      nn_processed_parts: {
        Row: {
          id: number;
          year: number;
          part: number;
          article_count: number;
          added_count: number;
          processed_at: string;
        };
        Insert: {
          id?: number;
          year: number;
          part: number;
          article_count?: number;
          added_count?: number;
          processed_at?: string;
        };
        Update: {
          id?: number;
          year?: number;
          part?: number;
          article_count?: number;
          added_count?: number;
          processed_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: AuditLog;
        Insert: {
          id?: number;
          actor_id?: string | null;
          action: AuditAction;
          application_id?: string | null;
          ip_address?: string | null;
          metadata?: Record<string, unknown> | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
