import { login } from "../auth/actions";
import styles from "./login.module.css";

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ message?: string }>;
}) {
    const params = await searchParams;

    return (
        <div className={styles.container}>
            <form className={styles.form} action={login}>
                <div className={styles.logoContainer}>
                    <div className={styles.logo}>A</div>
                    <h1 className={styles.title}>Allnisa Portal</h1>
                    <p className={styles.subtitle}>Panel de control de conversaciones</p>
                </div>

                <div className={styles.field}>
                    <label htmlFor="email">Email</label>
                    <input
                        className={styles.input}
                        name="email"
                        type="email"
                        placeholder="tu@email.com"
                        required
                        autoComplete="email"
                    />
                </div>

                <div className={styles.field}>
                    <label htmlFor="password">Contraseña</label>
                    <input
                        className={styles.input}
                        type="password"
                        name="password"
                        placeholder="••••••••"
                        required
                        autoComplete="current-password"
                    />
                </div>

                <button className={styles.button} type="submit">
                    Iniciar Sesión
                </button>

                {params?.message && (
                    <p className={styles.error}>{params.message}</p>
                )}

                <p className={styles.footer}>
                    Portal de gestión de WhatsApp
                </p>
            </form>
        </div>
    );
}
