from django.contrib import admin
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from nucleo import views, centro_mando, notificaciones, mascotas
from nucleo.auth_google import login_google, perfil_google


router = DefaultRouter()

router.register(
    r'publicaciones',
    views.PublicacionViewSet,
    basename='publicacion'
)

router.register(
    r'opciones-dialogo',
    views.OpcionDialogoViewSet,
    basename='opcion-dialogo'
)


urlpatterns = [
    path('api/mascota/', mascotas.mascota_actual, name='mascota_actual'),
    path('api/mascota/adoptar/', mascotas.adoptar, name='mascota_adoptar'),
    path('api/mascota/cuidar/', mascotas.cuidar, name='mascota_cuidar'),
    path('api/mascota/intercambio/', mascotas.intercambio, name='mascota_intercambio'),
    path('api/mascota/nombre/', mascotas.nombrar, name='mascota_nombre'),
    path('api/kaiser/mascotas/', mascotas.registro_mascotas, name='kaiser_mascotas'),
    path('api/notificaciones/', notificaciones.listar, name='notificaciones'),
    path('api/notificaciones/leer/', notificaciones.leer, name='notificaciones_leer'),
    path('api/kaiser/centro/', centro_mando.centro_mando, name='kaiser_centro'),
    path('api/kaiser/quests/', centro_mando.crear_quests, name='kaiser_crear_quests'),
    path('api/kaiser/quests/<int:mision_id>/', centro_mando.editar_quest, name='kaiser_editar_quest'),
    path('api/kaiser/quests/<int:mision_id>/dependencias/', centro_mando.editar_dependencias, name='kaiser_editar_dependencias'),
    path('api/kaiser/quests/<int:mision_id>/revision/', centro_mando.revisar_quest, name='kaiser_revisar_quest'),

    path("api/auth/google/", login_google, name="login_google"),
    path("api/auth/me/", perfil_google, name="perfil_google"),
    # ==================================================
    # ADMIN
    # ==================================================

    path(
        'admin/',
        admin.site.urls
    ),

    # ==================================================
    # ROUTER DRF
    # ==================================================

    path(
        'api/',
        include(router.urls)
    ),

    # ==================================================
    # DASHBOARD / ETAPAS
    # ==================================================

    path(
        'api/dashboard/',
        views.dashboard_proyecto,
        name='dashboard_proyecto'
    ),

    path(
        'api/etapas/',
        views.historial_etapas,
        name='historial_etapas'
    ),

    path(
        'api/etapas/<int:numero_etapa>/',
        views.detalle_etapa,
        name='detalle_etapa'
    ),

    # ==================================================
    # RANKING
    # ==================================================

    path(
        'api/ranking/',
        views.ranking_miembros,
        name='ranking_miembros'
    ),

    path(
        'api/ranking/mensual/',
        views.ranking_mensual,
        name='ranking_mensual'
    ),

    # ==================================================
    # MISIONES
    # ==================================================

    path(
        'api/mision-aleatoria/',
        views.obtener_mision_aleatoria,
        name='mision_aleatoria'
    ),

    path(
        'api/mision-activa/<str:nombre_usuario>/',
        views.obtener_mision_activa_usuario,
        name='mision_activa_usuario'
    ),

    path(
        'api/misiones/<int:mision_id>/tomar/',
        views.tomar_mision,
        name='tomar_mision'
    ),

    path('api/conversaciones/guardar/', views.guardar_conversacion, name='guardar_conversacion'),
    path('api/misiones/mias/', views.mis_quests, name='mis_quests'),
    path('api/misiones/<int:mision_id>/abandonar/', views.abandonar_mision, name='mision_abandonar'),
    path(
        'api/misiones/<int:mision_id>/entregar/',
        views.entregar_mision,
        name='mision_entregar'
    ),

    # ==================================================
    # MIEMBROS
    # ==================================================

    path(
        'api/miembros/<str:nombre_usuario>/estadisticas/',
        views.estadisticas_miembro,
        name='estadisticas_miembro'
    ),

    path(
        'api/miembros/<str:nombre_usuario>/archivos/',
        views.archivos_miembro,
        name='archivos_miembro'
    ),
]