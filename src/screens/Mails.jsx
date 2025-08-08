import React from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useQuery, gql } from '@apollo/client';
import { useFocusEffect } from '@react-navigation/native';

const GET_EMAILS = gql`
  query {
    allFetchedEmails {
      userId
      emailId
      email
    }
  }
`;

const Mails = () => {
  const { data, loading, error, refetch } = useQuery(GET_EMAILS);

  if (error) {
    if (error.networkError) {
      if (error.networkError.result) {
        console.log('Network error result:', error.networkError.result);
      }
    }
    if (error.graphQLErrors) {
      console.log('GraphQL errors:', error.graphQLErrors);
    }
  }

  useFocusEffect(
    React.useCallback(() => {
      refetch();
    }, [refetch])
  );

  const emails = data?.allFetchedEmails || [];

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Mails</Text>
      {loading ? (
        <ActivityIndicator size="large" color="#007AFF" style={styles.loader} />
      ) : error ? (
        <Text style={styles.errorText}>{error.message}</Text>
      ) : emails.length === 0 ? (
        <Text style={styles.emptyText}>No emails</Text>
      ) : (
        <ScrollView style={styles.scrollView}>
          {emails.map((item, idx) => {
            const email = item.email;
            return (
              <View key={item.emailId || idx} style={styles.emailCard}>
                <Text style={styles.subject}>{email.subject}</Text>
                <Text style={styles.bodyPreview}>{email.bodyPreview}</Text>
                <View style={styles.fromRow}>
                  <Text style={styles.fromLabel}>From: </Text>
                  <Text style={styles.fromName}>{email.from?.emailAddress?.name}</Text>
                  <Text style={styles.fromAddress}> ({email.from?.emailAddress?.address})</Text>
                </View>
                <Text style={styles.classification}>Classification: {email.inferenceClassification}</Text>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 16,
  },
  header: {
    fontSize: 24,
    color: '#000000',
    fontWeight: 'bold',
    marginBottom: 20,
  },
  scrollView: {
    flex: 1,
  },
  loader: {
    marginTop: 20,
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginTop: 20,
  },
  emptyText: {
    color: '#666',
    textAlign: 'center',
    marginTop: 20,
  },
  emailCard: {
    backgroundColor: '#f5f5f5',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 10,
    marginBottom: 16,
  },
  subject: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  bodyPreview: {
    color: '#333',
    fontSize: 14,
    marginBottom: 8,
  },
  fromRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  fromLabel: {
    color: '#666',
    fontSize: 13,
  },
  fromName: {
    color: '#007AFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  fromAddress: {
    color: '#666',
    fontSize: 13,
  },
  classification: {
    color: '#888',
    fontSize: 12,
    marginTop: 4,
  },
});

export default Mails; 