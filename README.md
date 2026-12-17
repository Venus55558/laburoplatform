# LABURO

**Donde el trabajo encuentra oportunidades.**

Marketplace argentino para conectar trabajadores independientes, profesionales, empresas, contratistas y personas que necesitan contratar servicios.

## Alcance acordado

- Lanzamiento inicial: Zona Oeste del Gran Buenos Aires.
- Expansión prevista: CABA, GBA y luego todo el país.
- Perfiles diferenciados: trabajador independiente, profesional, empresa y contratista.
- Publicaciones: búsquedas laborales, servicios, proyectos, contratos y pedidos a proveedores.
- Contacto: mensajería interna; no depender del intercambio público de teléfonos.
- Modelo comercial previsto: publicación de necesidades para clientes sin costo inicial; membresía económica para prestadores que buscan oportunidades, más opciones de visibilidad destacada y planes para empresas. Los precios se definirán antes del lanzamiento.

## Principios de producto

1. No presentar avisos de ejemplo como oportunidades reales.
2. No afirmar que una persona o empresa está verificada sin completar el proceso correspondiente.
3. Proteger datos personales y conversaciones privadas.
4. Incorporar reportes, bloqueos y moderación antes de abrir el servicio al público.
5. No habilitar cobros reales hasta integrar y probar el proveedor de pagos y sus webhooks.
6. No considerar un módulo terminado hasta que esté implementado, conectado, probado y revisado en móvil.

## Arquitectura prevista

- Aplicación web adaptable a celulares y computadoras (PWA como primera etapa).
- Next.js + TypeScript para la aplicación.
- Supabase para autenticación, base de datos, almacenamiento y mensajería en tiempo real.
- Mercado Pago para cobros y membresías en Argentina.
- Vercel para despliegue.

Las integraciones externas se configurarán cuando estén creadas las cuentas correspondientes. Nunca subir claves privadas, contraseñas ni tokens a GitHub.

## Estado

**Etapa 0 — Base del proyecto.** Repositorio creado. La implementación funcional todavía no está desplegada. Los datos de publicaciones que se usen durante el desarrollo serán claramente identificados como demostración.
