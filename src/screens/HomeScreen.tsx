
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  StatusBar,
} from 'react-native';

interface HomeScreenProps {
  onNewProject: () => void;
}

const projects = [
  {
    id: '1',
    name: 'Fonte simétrica',
    description: 'Fonte linear de alimentação',
    type: 'DC',
  },
  {
    id: '2',
    name: 'Oscilador CMOS',
    description: 'Oscilador de duas fases',
    type: 'Transient',
  },
];

export default function HomeScreen({ onNewProject }: HomeScreenProps) {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.logo}>CircuitLab</Text>
          <Text style={styles.version}>BETA</Text>
        </View>

        <View style={styles.welcome}>
          <Text style={styles.greeting}>WORKSPACE</Text>
          <Text style={styles.title}>Seus circuitos.</Text>
          <Text style={styles.subtitle}>
            Crie, simule e organize seus projetos eletrônicos.
          </Text>
        </View>

        <Pressable
          style={styles.newProject}
          onPress={onNewProject}
        >
          <Text style={styles.plus}>＋</Text>
          <View>
            <Text style={styles.newProjectTitle}>Novo circuito</Text>
            <Text style={styles.newProjectSubtitle}>
              Comece um projeto do zero
            </Text>
          </View>
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Projetos recentes</Text>
          <Text style={styles.projectCount}>{projects.length} projetos</Text>
        </View>

        {projects.map((project) => (
          <Pressable key={project.id} style={styles.projectCard}>
            <View style={styles.projectIcon}>
              <Text style={styles.projectIconText}>⌘</Text>
            </View>

            <View style={styles.projectInfo}>
              <Text style={styles.projectName}>{project.name}</Text>
              <Text style={styles.projectDescription}>
                {project.description}
              </Text>
            </View>

            <Text style={styles.projectType}>{project.type}</Text>
          </Pressable>
        ))}

        <Text style={styles.footer}>
          CIRCUITLAB · ELECTRONIC DESIGN & SIMULATION
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1422',
  },
  content: {
    padding: 24,
    paddingTop: 55,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logo: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: 'bold',
  },
  version: {
    color: '#70B9FF',
    fontSize: 11,
    letterSpacing: 2,
  },
  welcome: {
    marginTop: 65,
    marginBottom: 30,
  },
  greeting: {
    color: '#70B9FF',
    fontSize: 11,
    letterSpacing: 3,
    fontWeight: 'bold',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: 'bold',
    marginTop: 12,
  },
  subtitle: {
    color: '#9EADC0',
    fontSize: 14,
    marginTop: 10,
    lineHeight: 22,
  },
  newProject: {
    backgroundColor: '#155A91',
    borderRadius: 14,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    marginBottom: 40,
  },
  plus: {
    color: '#FFFFFF',
    fontSize: 32,
  },
  newProjectTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  newProjectSubtitle: {
    color: '#C9E3F8',
    fontSize: 12,
    marginTop: 5,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  projectCount: {
    color: '#8293A9',
    fontSize: 12,
  },
  projectCard: {
    backgroundColor: '#172438',
    borderRadius: 13,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  projectIcon: {
    width: 43,
    height: 43,
    borderRadius: 10,
    backgroundColor: '#243D5C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  projectIconText: {
    color: '#8CCAFF',
    fontSize: 22,
  },
  projectInfo: {
    flex: 1,
    marginLeft: 13,
  },
  projectName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  projectDescription: {
    color: '#8D9CB0',
    fontSize: 11,
    marginTop: 5,
  },
  projectType: {
    color: '#8CCAFF',
    fontSize: 10,
  },
  footer: {
    color: '#52647B',
    fontSize: 9,
    letterSpacing: 1,
    textAlign: 'center',
    marginTop: 50,
  },
});
