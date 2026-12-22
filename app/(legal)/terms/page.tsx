import type { Metadata } from "next"
import Link from "next/link"
import { CONTROLLER, LegalDoc } from "@/components/legal/legal-doc"

export const metadata: Metadata = {
  title: "Términos y Condiciones",
  description:
    "Condiciones de uso de Mitra: cuenta, suscripción, pagos, contenido y normas de la comunidad.",
}

export default function TermsPage() {
  return (
    <LegalDoc title="Términos y Condiciones" updatedAt="20 de diciembre de 2026">
      <p>
        Estas condiciones regulan el uso de {CONTROLLER.brand} (
        {CONTROLLER.site}), titularidad de {CONTROLLER.name}. Al crear una cuenta
        aceptas lo que sigue, así que merece la pena leerlo.
      </p>

      <h2>1. Qué es esta plataforma</h2>
      <p>
        {CONTROLLER.brand} es una plataforma de formación y acompañamiento en
        desarrollo personal: formaciones en vídeo, ejercicios, un diario de
        reflexión privado, una comunidad y sesiones de mentoría.
      </p>

      <h2>2. Naturaleza del servicio — importante</h2>
      <p>
        El contenido tiene finalidad <strong>formativa y de crecimiento
        personal</strong>. <strong>No es asistencia sanitaria, psicológica,
        terapéutica, jurídica ni financiera</strong>, y no sustituye el criterio
        de un profesional colegiado.
      </p>
      <p>
        Si atraviesas una crisis o tienes un problema de salud mental, acude a un
        profesional sanitario. En España, el teléfono de atención a la conducta
        suicida es el <strong>024</strong> y las urgencias, el{" "}
        <strong>112</strong>.
      </p>
      <p>
        Los contenidos sobre arquetipos, carta natal y leyes universales se
        ofrecen como <strong>herramientas simbólicas de autoconocimiento</strong>,
        sin pretensión de validez científica ni capacidad predictiva.
      </p>

      <h2>3. Cuenta</h2>
      <ul>
        <li>Debes tener al menos 14 años, o autorización de tus tutores legales.</li>
        <li>Los datos que facilites deben ser veraces y estar actualizados.</li>
        <li>
          La cuenta es <strong>personal e intransferible</strong>: no puedes
          compartir tus credenciales ni el acceso al contenido.
        </li>
        <li>
          Eres responsable de lo que ocurra bajo tu cuenta. Avísanos si detectas
          un uso no autorizado.
        </li>
      </ul>

      <h2>4. Acceso, precios y pagos</h2>
      <ul>
        <li>
          Puedes probar la primera clase de cada formación gratis.
          El acceso completo se puede comprar de dos formas independientes.
        </li>
        <li>
          <strong>Pago único.</strong> Conservas el acceso al contenido de forma
          permanente, sin cuotas. Las sesiones de mentoría se pagan aparte.
        </li>
        <li>
          <strong>Acompañamiento mensual.</strong> Incluye el acceso completo,
          mentoría individual y talleres en directo mientras la suscripción esté
          activa. Al cancelar, conservas cualquier acceso permanente que hayas comprado.
        </li>
        <li>
          Los pagos se procesan a través de <strong>Stripe</strong>. No
          almacenamos los datos de tu tarjeta.
        </li>
        <li>
          Los precios se muestran con los impuestos aplicables antes de
          confirmar la compra.
        </li>
        <li>
          Salvo indicación distinta, la suscripción se <strong>renueva
          automáticamente</strong> por periodos iguales.
        </li>
        <li>
          Puedes <strong>cancelar cuando quieras</strong> desde{" "}
          <Link href="/billing">Acceso y pagos</Link>. La cancelación surte efecto
          al final del periodo ya pagado, sin penalización y sin devolución
          proporcional del periodo en curso.
        </li>
        <li>
          Podemos actualizar los precios avisando con al menos 30 días de
          antelación; si no estás de acuerdo, puedes cancelar antes de que se
          apliquen.
        </li>
      </ul>

      <h2>5. Derecho de desistimiento</h2>
      <p>
        Como consumidor tienes <strong>14 días naturales</strong> para desistir
        del contrato sin justificación, escribiendo a {CONTROLLER.email}.
      </p>
      <p>
        <strong>Excepción legal:</strong> al tratarse de contenido digital de
        acceso inmediato, si solicitas empezar a usarlo durante ese plazo y
        aceptas expresamente que pierdes el derecho de desistimiento una vez
        comenzada la ejecución, <strong>este decae</strong> (art. 103.m del texto
        refundido de la Ley General para la Defensa de los Consumidores y
        Usuarios). Si no has accedido a ningún contenido de pago, te devolvemos
        el importe íntegro.
      </p>

      <h2>6. Propiedad intelectual</h2>
      <p>
        Los vídeos, textos, ejercicios, materiales descargables, marca y diseño
        son propiedad de {CONTROLLER.name} o se usan con licencia. Al acceder al contenido
        obtienes una <strong>licencia personal, limitada, revocable y no
        transferible</strong> para consumirlos dentro de la plataforma.
      </p>
      <p>Queda expresamente prohibido:</p>
      <ul>
        <li>Descargar, grabar, copiar o redistribuir el contenido.</li>
        <li>Compartir tus credenciales o revender el acceso.</li>
        <li>Usar el contenido con fines comerciales o formativos propios.</li>
      </ul>
      <p>
        Lo que <strong>tú</strong> publicas sigue siendo tuyo. Al publicarlo en la
        comunidad nos concedes una licencia no exclusiva para mostrarlo dentro de
        la plataforma, que termina cuando lo borras.
      </p>
      <h3 id="licencia-testimonios">Licencia de testimonios audiovisuales</h3>
      <p>
        Si decides aportar un testimonio, conservas todos tus derechos y concedes
        a {CONTROLLER.name} una licencia <strong>no exclusiva, gratuita,
        revocable, no sublicenciable salvo a proveedores técnicos y limitada</strong>{" "}
        a alojar, reproducir, comunicar públicamente y realizar adaptaciones
        estrictamente técnicas de tu imagen, voz, texto y vídeo. La licencia solo
        cubre la finalidad, audiencia, canales y plazo que aceptes expresamente en
        el formulario independiente. No permite vender el testimonio, cederlo para
        campañas de terceros, crear imitaciones de tu voz o imagen, ni ampliar su
        uso sin pedir una nueva autorización.
      </p>
      <p>
        El envío queda pendiente de moderación: podemos no publicarlo o retirarlo
        por privacidad, seguridad, legalidad, exactitud o normas de convivencia.
        Los ajustes de formato, duración o subtitulado no cambiarán el sentido;
        cualquier edición sustancial requerirá tu aprobación. El testimonio no se
        publicará automáticamente y se solicitará revisión jurídica previa,
        especialmente si menciona salud mental, diagnósticos, tratamientos o
        resultados personales.
      </p>
      <p>
        Puedes retirar la licencia y solicitar la eliminación escribiendo a{" "}
        <a href={`mailto:${CONTROLLER.email}?subject=Retirada%20de%20testimonio`}>
          {CONTROLLER.email}
        </a>. Dejaremos de usar el contenido y lo retiraremos según la{" "}
        <Link href="/privacy#testimonios-audiovisuales">Política de Privacidad</Link>.
        La retirada no afecta a tratamientos anteriores que fueran legítimos ni
        obliga a alterar materiales ya distribuidos fuera de nuestro control,
        aunque adoptaremos medidas razonables para solicitar su retirada.
      </p>

      <h2>7. Normas de convivencia</h2>
      <p>La comunidad y la mensajería existen para acompañarse. No se permite:</p>
      <ul>
        <li>Acoso, insultos, discriminación o incitación al odio.</li>
        <li>Difundir contenido de terceros sin permiso o datos privados ajenos.</li>
        <li>Spam, promoción no autorizada o captación de clientes.</li>
        <li>Suplantar a otras personas.</li>
        <li>Ofrecer consejo sanitario o terapéutico haciéndose pasar por profesional.</li>
      </ul>
      <p>
        Podemos retirar contenido y suspender cuentas que incumplan estas normas.
        Puedes limitar quién te escribe desde{" "}
        <Link href="/profile/settings">Configuración</Link>.
      </p>

      <h2>8. Mentoría</h2>
      <p>
        Las sesiones se reservan según la disponibilidad de la agenda. Con
        Acompañamiento activo, la mentoría está incluida. Si solo tienes el
        acceso permanente, verás el precio de la sesión antes de pagar.
        Las cancelaciones con menos
        de 24 horas de antelación pueden no ser reembolsables. La mentoría es
        acompañamiento formativo, no terapia.
      </p>

      <h2>9. Disponibilidad</h2>
      <p>
        Trabajamos para mantener el servicio disponible, pero no garantizamos
        funcionamiento ininterrumpido: puede haber mantenimientos, incidencias de
        terceros o cambios en el contenido. Avisaremos de las paradas
        programadas cuando sea posible.
      </p>

      <h2>10. Responsabilidad</h2>
      <p>
        Respondemos de los daños directos que se deriven de un incumplimiento
        nuestro. No respondemos del uso que hagas de los contenidos ni de las
        decisiones personales, profesionales o de salud que tomes a partir de
        ellos. Nada de lo aquí dicho limita los derechos que la ley te reconoce
        como consumidor.
      </p>

      <h2>11. Suspensión y baja</h2>
      <p>
        Puedes darte de baja cuando quieras desde{" "}
        <Link href="/profile/settings">Configuración</Link>. Podemos suspender o
        cerrar cuentas que incumplan gravemente estas condiciones, informando del
        motivo salvo que la ley lo impida.
      </p>

      <h2>12. Ley aplicable y reclamaciones</h2>
      <p>
        Estas condiciones se rigen por la <strong>legislación española</strong>.
        Para cualquier controversia, si eres consumidor podrás acudir a los
        juzgados de tu domicilio. También puedes usar la{" "}
        <a
          href="https://ec.europa.eu/consumers/odr"
          target="_blank"
          rel="noopener noreferrer"
        >
          plataforma europea de resolución de litigios en línea
        </a>
        .
      </p>
      <p>
        Consulta también nuestra{" "}
        <Link href="/privacy">Política de Privacidad</Link> y la{" "}
        <Link href="/cookies">Política de Cookies</Link>.
      </p>
    </LegalDoc>
  )
}
