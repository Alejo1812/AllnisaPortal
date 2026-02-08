# Allnisa Portal - Multi-Tenant WhatsApp Inbox

Portal de control para visualizar y gestionar conversaciones de WhatsApp. Multi-tenant real con Row Level Security (RLS) de Supabase.

## ⚠️ Arquitectura Crítica

```
┌─────────────┐     webhook      ┌─────────────┐     WhatsApp API     ┌─────────────┐
│   Portal    │ ──────────────── │    n8n      │ ───────────────────  │  WhatsApp   │
│  (Next.js)  │                  │  (source    │                      │   Cloud     │
│             │                  │   of truth) │                      │             │
└─────────────┘                  └─────────────┘                      └─────────────┘
       │                                │
       │  RLS (read)                    │  service_role (write)
       ▼                                ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              Supabase (PostgreSQL)                               │
│  public.clients | public.conversations | public.messages | public.profiles      │
└─────────────────────────────────────────────────────────────────────────────────┘
```

**Reglas inquebrantables:**
- El portal **NO escribe** en `public.messages`
- `sendMessage` solo llama al webhook `N8N_WEBHOOK_SEND_MESSAGE`
- n8n inserta mensajes con `service_role` (source of truth)
- El portal usa `anon` key + sesión de usuario (RLS activo)

---

## Requisitos Previos

1. Supabase con tablas existentes (`clients`, `conversations`, `messages`)
2. Schema ejecutado: `profiles`, `audit_logs`, columnas `taken_by_user_id`/`taken_at`
3. n8n con webhooks configurados

---

## Instalación Local

```bash
# 1. Clonar e instalar
cd allnisa-portal
npm install

# 2. Configurar variables de entorno
cp .env.example .env
# Editar .env con tus valores

# 3. Ejecutar
npm run dev
```

Abrir http://localhost:3000

---

## Variables de Entorno

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
N8N_WEBHOOK_SEND_MESSAGE=https://n8n.tudominio.com/webhook/xxx
N8N_WEBHOOK_SET_MODE=https://n8n.tudominio.com/webhook/yyy  # opcional
```

---

## Deploy en Producción (Docker)

### 1. Construir y ejecutar

```bash
docker-compose up -d --build
```

### 2. Configurar dominio en Caddyfile

Editar `Caddyfile` y cambiar `your-domain.com` por tu dominio real.

### 3. Verificar

```bash
docker-compose logs -f
```

---

## Crear Usuario del Portal

1. **Crear usuario en Supabase Auth:**
   - Dashboard → Authentication → Users → Invite User
   - Ingresar email y enviar invitación

2. **Vincular usuario a cliente:**
   ```sql
   INSERT INTO public.profiles (user_id, client_id, role, full_name)
   VALUES 
     ('UUID_DEL_USUARIO', 'UUID_DEL_CLIENTE', 'agent', 'Nombre del Agente');
   ```

3. **Roles disponibles:** `admin` | `agent`

---

## Webhooks para n8n

### POST `N8N_WEBHOOK_SEND_MESSAGE`

El portal envía:
```json
{
  "client_id": "uuid",
  "conversation_id": "uuid",
  "to": "+5491112345678",
  "text": "Mensaje del agente",
  "sent_by_user_id": "uuid"
}
```

n8n debe:
1. Enviar mensaje vía WhatsApp Cloud API
2. Insertar en `public.messages`:
   ```sql
   INSERT INTO public.messages (client_id, conversation_id, direction, text, provider)
   VALUES ($client_id, $conversation_id, 'outbound', $text, 'human');
   ```
3. Actualizar `public.conversations`:
   ```sql
   UPDATE public.conversations 
   SET last_outbound_at = now() 
   WHERE id = $conversation_id;
   ```

### POST `N8N_WEBHOOK_SET_MODE` (Opcional)

```json
{
  "client_id": "uuid",
  "conversation_id": "uuid",
  "mode": "auto|human",
  "changed_by_user_id": "uuid"
}
```

---

## Estructura del Proyecto

```
src/
├── actions/
│   └── chat.ts              # sendMessage, setMode, takeover
├── app/
│   ├── auth/actions.ts      # login, logout
│   ├── c/[id]/page.tsx      # Vista de conversación
│   ├── login/page.tsx       # Login
│   └── page.tsx             # Inbox
├── components/
│   └── ChatInterface.tsx    # UI del chat
├── lib/
│   └── database.types.ts    # Tipos TypeScript
├── utils/
│   ├── rate-limit.ts        # Rate limiting
│   └── supabase/            # Clientes Supabase
└── middleware.ts            # Auth middleware
```

---

## Checklist de Seguridad

| Check | Descripción |
|-------|-------------|
| ✅ | RLS habilitado en `conversations`, `messages`, `profiles`, `audit_logs`, `clients` |
| ✅ | Policies usan `auth.uid()` + subquery a `profiles` |
| ✅ | Policy UPDATE de `conversations` tiene `WITH CHECK` |
| ✅ | No hay INSERT/UPDATE en `messages` desde el portal |
| ✅ | `.env` NO contiene `service_role` key |
| ✅ | Caddyfile configurado con HTTPS |
| ✅ | `.env` está en `.gitignore` |

---

## Troubleshooting

### "Conversation not found" cuando la conversación existe
- Verificar que el usuario tiene un registro en `public.profiles`
- Verificar que `profiles.client_id` coincide con `conversations.client_id`

### El mensaje no aparece después de enviarlo
- El portal NO inserta mensajes. Verificar que n8n procesó el webhook.
- Refrescar la página para ver el mensaje insertado por n8n.

### "Rate limit exceeded"
- Esperar 60 segundos e intentar nuevamente.
- El límite es 10 mensajes/minuto por usuario.

---

## Licencia

Propietario - Allnisa
