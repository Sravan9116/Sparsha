package com.sparsha.app.di

import com.sparsha.app.BuildConfig
import com.sparsha.app.data.remote.AuthInterceptor
import com.sparsha.app.data.remote.SparshaApiService
import com.sparsha.app.data.remote.SupabaseAuthApi
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit
import javax.inject.Named
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {

    // NOTE: Body logging is intentionally omitted so chat message content is never logged.
    @Provides
    @Singleton
    @Named("backendClient")
    fun provideBackendOkHttp(authInterceptor: AuthInterceptor): OkHttpClient =
        OkHttpClient.Builder()
            .addInterceptor(authInterceptor)
            .connectTimeout(12, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .writeTimeout(15, TimeUnit.SECONDS)
            .build()

    @Provides
    @Singleton
    @Named("authClient")
    fun provideAuthOkHttp(): OkHttpClient =
        OkHttpClient.Builder()
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .build()

    @Provides
    @Singleton
    fun provideSparshaApi(@Named("backendClient") client: OkHttpClient): SparshaApiService {
        val baseUrl = BuildConfig.BASE_URL.trimEnd('/') + "/"
        return Retrofit.Builder()
            .baseUrl(baseUrl)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(SparshaApiService::class.java)
    }

    @Provides
    @Singleton
    fun provideSupabaseAuthApi(@Named("authClient") client: OkHttpClient): SupabaseAuthApi {
        val url = BuildConfig.SUPABASE_URL.trimEnd('/') + "/"
        return Retrofit.Builder()
            .baseUrl(url)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(SupabaseAuthApi::class.java)
    }
}
